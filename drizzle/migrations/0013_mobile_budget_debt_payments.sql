CREATE TABLE public.supplier_debt_payments (
  id uuid PRIMARY KEY,
  debt_id uuid NOT NULL REFERENCES public.supplier_debts(id) ON DELETE CASCADE,
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  amount numeric NOT NULL CHECK (amount > 0),
  payment_source text NOT NULL CHECK (payment_source IN ('cash','card','other')),
  as_expense boolean NOT NULL DEFAULT true,
  created_by uuid NOT NULL DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX supplier_debt_payments_debt_id_idx ON public.supplier_debt_payments (debt_id);
CREATE INDEX supplier_debt_payments_business_id_idx ON public.supplier_debt_payments (business_id);
CREATE INDEX IF NOT EXISTS supplier_debts_business_settled_idx ON public.supplier_debts (business_id, is_settled, due_date);

GRANT SELECT, INSERT ON public.supplier_debt_payments TO authenticated;
GRANT ALL ON public.supplier_debt_payments TO service_role;

ALTER TABLE public.supplier_debt_payments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins view debt payments of the active business"
  ON public.supplier_debt_payments FOR SELECT TO authenticated
  USING (public.is_admin() AND business_id = public.current_business_id() AND public.is_member_of(business_id));

CREATE POLICY "Admins record debt payments of the active business"
  ON public.supplier_debt_payments FOR INSERT TO authenticated
  WITH CHECK (public.is_admin() AND business_id = public.current_business_id() AND public.is_member_of(business_id) AND created_by = auth.uid());

CREATE OR REPLACE FUNCTION public.mobile_budget_pay_debt(_id uuid, _debt_id uuid, _business_id uuid, _amount numeric, _source text, _as_expense boolean, _paid_at timestamptz)
RETURNS void
LANGUAGE plpgsql
SET search_path TO ''
AS $function$
DECLARE
  debt record;
  outstanding numeric;
  applied numeric;
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_admin() OR _business_id IS DISTINCT FROM public.current_business_id() OR NOT public.is_member_of(_business_id) THEN
    RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501';
  END IF;
  IF _amount IS NULL OR _amount <= 0 OR _amount::text IN ('NaN','Infinity','-Infinity') OR _source NOT IN ('cash','card','other') OR _paid_at IS NULL OR _as_expense IS NULL THEN
    RAISE EXCEPTION 'Invalid payment' USING ERRCODE = '22023';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(_id::text, 0));
  -- A retried request finds its own payment and changes nothing.
  IF EXISTS (SELECT 1 FROM public.supplier_debt_payments WHERE id = _id AND business_id = _business_id) THEN RETURN; END IF;

  SELECT provider, description, amount, paid_amount INTO debt
    FROM public.supplier_debts WHERE id = _debt_id AND business_id = _business_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Unknown debt' USING ERRCODE = '22023'; END IF;

  outstanding := greatest(0, debt.amount - debt.paid_amount);
  applied := least(round(_amount, 2), outstanding);
  IF applied <= 0 THEN RAISE EXCEPTION 'Debt already settled' USING ERRCODE = '22023'; END IF;

  INSERT INTO public.supplier_debt_payments (id, debt_id, business_id, amount, payment_source, as_expense, created_by)
  VALUES (_id, _debt_id, _business_id, applied, _source, _as_expense, auth.uid());

  UPDATE public.supplier_debts
     SET paid_amount = debt.paid_amount + applied,
         is_settled = (debt.paid_amount + applied) >= debt.amount - 0.001
   WHERE id = _debt_id AND business_id = _business_id;

  IF _as_expense THEN
    INSERT INTO public.expense_entries (id, business_id, amount, payment_source, note, paid_at, created_by)
    VALUES (_id, _business_id, applied, _source,
            debt.provider || CASE WHEN debt.description <> '' THEN ' - ' || debt.description ELSE '' END,
            _paid_at, auth.uid());
  END IF;
END
$function$;

REVOKE ALL ON FUNCTION public.mobile_budget_pay_debt(uuid, uuid, uuid, numeric, text, boolean, timestamptz) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mobile_budget_pay_debt(uuid, uuid, uuid, numeric, text, boolean, timestamptz) TO authenticated, service_role;