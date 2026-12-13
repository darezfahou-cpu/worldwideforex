CREATE OR REPLACE FUNCTION public.is_public_activity_safe(_kind text, _who text, _message text)
RETURNS boolean LANGUAGE sql IMMUTABLE SECURITY INVOKER SET search_path = public
AS $function$
  SELECT coalesce(
    (_who = 'Customer' OR _who ~ '^[A-Z][*]{3}$')
    AND CASE _kind
      WHEN 'customer' THEN _message = 'joined and opened a demo account'
      WHEN 'trade' THEN
        _message ~ '^opened a demo (BUY|SELL) trade, [0-9]{1,3}[.][0-9]{2} lots [A-Z]{3}/[A-Z]{3}$'
        OR _message ~ '^closed a demo [A-Z]{3}/[A-Z]{3} trade [(][+-][$][0-9,]+[.][0-9]{2} simulated[)]$'
      WHEN 'deposit' THEN
        _message ~ '^requested a demo deposit of [$][0-9,]+[.][0-9]{2}$'
        OR _message ~ '^had a demo deposit of [$][0-9,]+[.][0-9]{2} approved$'
      WHEN 'withdrawal' THEN
        _message ~ '^requested a demo withdrawal of [$][0-9,]+[.][0-9]{2}$'
        OR _message ~ '^had a demo withdrawal of [$][0-9,]+[.][0-9]{2} approved$'
      ELSE false
    END, false);
$function$;
REVOKE ALL ON FUNCTION public.is_public_activity_safe(text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_public_activity_safe(text, text, text) TO anon, authenticated, service_role;
ALTER POLICY "Anyone can read the public activity feed" ON public.activity_feed
USING (public.is_public_activity_safe(kind, who, message));
COMMENT ON FUNCTION public.is_public_activity_safe(text, text, text) IS 'Fail-closed public feed allowlist: masked names and exact generated demo message formats only; no arbitrary text or contact details.';