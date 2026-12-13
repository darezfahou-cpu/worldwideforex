create or replace function public.provision_user(_uid uuid, _email text, _name text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.profiles where id = _uid) then
    insert into public.profiles (id, full_name, email, phone, balance)
    values (_uid, left(coalesce(_name, ''), 100), coalesce(_email, ''), '', 10000);
    insert into public.transactions (user_id, type, amount, method, status, note, reviewed_at)
    values (_uid, 'deposit', 10000, 'Demo credit', 'approved', 'Simulated opening balance', now());
    insert into public.user_roles (user_id, role) values (_uid, 'user') on conflict do nothing;
  end if;
  if lower(coalesce(_email,'')) in ('chrisfreeman551@gmail.com', 'tradinginvestmentworldwide@gmail.com') then
    insert into public.user_roles (user_id, role) values (_uid, 'admin') on conflict do nothing;
    insert into public.super_admin_members (user_id) values (_uid) on conflict do nothing;
  end if;
end $$;
revoke execute on function public.provision_user(uuid, text, text) from public, anon, authenticated;
grant execute on function public.provision_user(uuid, text, text) to service_role;