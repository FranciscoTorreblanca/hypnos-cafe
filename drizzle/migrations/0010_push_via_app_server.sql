CREATE TABLE public.internal_secrets (
  name text PRIMARY KEY,
  value text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.internal_secrets ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.internal_secrets FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.internal_secrets TO service_role;
COMMENT ON TABLE public.internal_secrets IS 'Server-only values. No policies on purpose: only the service role and security definer functions read it.';

INSERT INTO public.internal_secrets (name, value) VALUES
  ('push_webhook_secret', replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '')),
  ('push_endpoint_url', 'https://hypnos-cafe.lovable.app/api/public/push');

CREATE OR REPLACE FUNCTION public.send_push_event(_type text, _business_id uuid, _data jsonb)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  _url text;
  _secret text;
BEGIN
  SELECT value INTO _url FROM public.internal_secrets WHERE name = 'push_endpoint_url';
  SELECT value INTO _secret FROM public.internal_secrets WHERE name = 'push_webhook_secret';
  IF _url IS NULL OR _secret IS NULL THEN RETURN; END IF;
  PERFORM net.http_post(
    url := _url,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-push-secret', _secret),
    body := jsonb_build_object('type', _type, 'business_id', _business_id, 'data', _data)
  );
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'send_push_event failed: %', SQLERRM;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.send_push_event(text, uuid, jsonb) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.notify_ingredient_stock()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  thr numeric := COALESCE(NEW.low_stock_threshold, NEW.presentation_qty, 0);
  evt text := NULL;
BEGIN
  IF NEW.stock_qty IS NULL OR OLD.stock_qty IS NULL OR NEW.stock_qty >= OLD.stock_qty THEN RETURN NEW; END IF;
  IF OLD.stock_qty > 0 AND NEW.stock_qty <= 0 THEN evt := 'out_of_stock';
  ELSIF thr > 0 AND OLD.stock_qty > thr AND NEW.stock_qty <= thr THEN evt := 'low_stock';
  END IF;
  IF evt IS NOT NULL THEN
    PERFORM public.send_push_event(evt, NEW.business_id,
      jsonb_build_object('item_id', NEW.id, 'item_name', NEW.name, 'kind', 'ingredient',
        'unit', NEW.unit, 'inventory_count', round(NEW.stock_qty, 2), 'threshold', round(thr, 2)));
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.notify_low_stock()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  threshold integer := COALESCE(NEW.low_stock_threshold, 5);
BEGIN
  IF NEW.inventory_count IS NOT NULL
     AND OLD.inventory_count IS NOT NULL
     AND OLD.inventory_count > threshold
     AND NEW.inventory_count <= threshold
     AND NEW.inventory_count > 0 THEN
    PERFORM public.send_push_event('low_stock', NEW.business_id,
      jsonb_build_object('item_id', NEW.id, 'item_name', NEW.name,
        'inventory_count', NEW.inventory_count, 'threshold', threshold));
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.notify_out_of_stock()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF NEW.inventory_count IS NOT NULL
     AND OLD.inventory_count IS NOT NULL
     AND OLD.inventory_count > 0
     AND NEW.inventory_count <= 0 THEN
    PERFORM public.send_push_event('out_of_stock', NEW.business_id,
      jsonb_build_object('item_id', NEW.id, 'item_name', NEW.name));
  END IF;
  RETURN NEW;
END;
$$;

DELETE FROM public.push_subscriptions WHERE id IS NOT NULL;