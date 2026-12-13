drop function public.reset_site_text(text);
create function public.reset_site_text(_original text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or not public.has_role(auth.uid(), 'admin') then raise exception 'Administrator access required'; end if;
  if _original is null then delete from public.site_texts where true; else delete from public.site_texts where original = _original; end if;
end $$;
revoke execute on function public.reset_site_text(text) from public, anon;
grant execute on function public.reset_site_text(text) to authenticated;