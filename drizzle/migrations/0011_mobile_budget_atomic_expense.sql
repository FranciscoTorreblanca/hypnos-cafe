CREATE OR REPLACE FUNCTION public.mobile_budget_add_expense(_id uuid, _business_id uuid, _category_id uuid, _amount numeric, _source text, _note text, _paid_at timestamptz, _fixed_id uuid, _expected_due date, _next_due date)
RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE actual_due date;
BEGIN
 IF auth.uid() IS NULL OR NOT public.is_admin() OR _business_id IS DISTINCT FROM public.current_business_id() OR NOT public.is_member_of(_business_id) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 IF _amount IS NULL OR _amount <= 0 OR _amount::text IN ('NaN','Infinity','-Infinity') OR _source NOT IN ('cash','card','other') OR _paid_at IS NULL THEN RAISE EXCEPTION 'Invalid expense' USING ERRCODE='22023'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(_id::text, 0));
 IF EXISTS (SELECT 1 FROM public.expense_entries WHERE id=_id AND business_id=_business_id) THEN RETURN; END IF;
 IF NOT EXISTS (SELECT 1 FROM public.budget_categories WHERE id=_category_id AND business_id=_business_id) THEN RAISE EXCEPTION 'Unknown category' USING ERRCODE='22023'; END IF;
 IF _fixed_id IS NOT NULL THEN
  SELECT next_due_date INTO actual_due FROM public.recurring_expenses WHERE id=_fixed_id AND business_id=_business_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Unknown fixed expense' USING ERRCODE='22023'; END IF;
  IF actual_due IS DISTINCT FROM _expected_due THEN RAISE EXCEPTION 'Fixed expense changed; retry' USING ERRCODE='40001'; END IF;
 END IF;
 INSERT INTO public.expense_entries(id,business_id,category_id,amount,payment_source,note,paid_at,recurring_id,created_by) VALUES(_id,_business_id,_category_id,round(_amount,2),_source,_note,_paid_at,_fixed_id,auth.uid());
 IF _fixed_id IS NOT NULL AND _next_due IS NOT NULL THEN
  UPDATE public.recurring_expenses SET next_due_date=_next_due WHERE id=_fixed_id AND business_id=_business_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Cannot update fixed expense' USING ERRCODE='42501'; END IF;
 END IF;
END $$;
REVOKE ALL ON FUNCTION public.mobile_budget_add_expense(uuid,uuid,uuid,numeric,text,text,timestamptz,uuid,date,date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mobile_budget_add_expense(uuid,uuid,uuid,numeric,text,text,timestamptz,uuid,date,date) TO authenticated;