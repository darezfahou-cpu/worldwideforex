
create type public.app_role as enum ('admin', 'user');

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  role public.app_role not null,
  unique (user_id, role)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;
revoke execute on function public.has_role(uuid, public.app_role) from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated, service_role;

create policy "Users read own roles, admins read all" on public.user_roles
  for select to authenticated
  using (user_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')));

create sequence public.account_no_seq start 100001;

create table public.profiles (
  id uuid primary key,
  account_no bigint not null unique default nextval('public.account_no_seq'),
  full_name text not null default '',
  email text not null default '',
  phone text not null default '',
  status text not null default 'active' check (status in ('active','suspended')),
  balance numeric(14,2) not null default 0,
  created_at timestamptz not null default now()
);
grant select on public.profiles to authenticated;
grant update (full_name, phone) on public.profiles to authenticated;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;
create policy "Read own profile or admin" on public.profiles
  for select to authenticated
  using (id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')));
create policy "Update own profile" on public.profiles
  for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  type text not null check (type in ('deposit','withdrawal')),
  amount numeric(14,2) not null check (amount > 0),
  method text not null default '',
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  note text not null default '',
  reviewed_by uuid,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);
create index transactions_user_created_idx on public.transactions (user_id, created_at desc);
create index transactions_status_idx on public.transactions (status, created_at desc);
grant select on public.transactions to authenticated;
grant all on public.transactions to service_role;
alter table public.transactions enable row level security;
create policy "Read own transactions or admin" on public.transactions
  for select to authenticated
  using (user_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')));

create table public.positions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  pair text not null,
  side text not null check (side in ('buy','sell')),
  lots numeric(6,2) not null check (lots > 0),
  open_price numeric(14,5) not null,
  close_price numeric(14,5),
  pnl numeric(14,2),
  status text not null default 'open' check (status in ('open','closed')),
  opened_at timestamptz not null default now(),
  closed_at timestamptz
);
create index positions_user_opened_idx on public.positions (user_id, opened_at desc);
grant select on public.positions to authenticated;
grant all on public.positions to service_role;
alter table public.positions enable row level security;
create policy "Read own positions or admin" on public.positions
  for select to authenticated
  using (user_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')));

-- Sample (not live) price: a deterministic wave around a fixed base, mirrored in the app for charts.
create or replace function public.sample_price(_pair text)
returns numeric language sql stable set search_path = public as $$
  select round((b.base * (1 + 0.004*sin(t.t/300.0 + b.ph) + 0.0015*sin(t.t/47.0 + b.ph*2) + 0.0006*sin(t.t/11.0 + b.ph*3)))::numeric, b.dp)
  from (values
    ('EUR/USD', 1.0850::float8, 0.3::float8, 5),
    ('GBP/USD', 1.2700, 1.1, 5),
    ('USD/JPY', 151.20, 2.0, 3),
    ('AUD/USD', 0.6550, 2.9, 5),
    ('USD/CAD', 1.3600, 3.7, 5),
    ('USD/CHF', 0.8850, 4.6, 5)
  ) as b(pair, base, ph, dp),
  (select extract(epoch from clock_timestamp())::float8 as t) t
  where b.pair = _pair
$$;
grant execute on function public.sample_price(text) to authenticated, service_role;

create or replace function public.available_balance(_uid uuid)
returns numeric language sql stable security definer set search_path = public as $$
  select p.balance
    - coalesce((select sum(amount) from public.transactions where user_id = _uid and type = 'withdrawal' and status = 'pending'), 0)
    - coalesce((select sum(lots) * 1000 from public.positions where user_id = _uid and status = 'open'), 0)
  from public.profiles p where p.id = _uid
$$;
revoke execute on function public.available_balance(uuid) from public, anon, authenticated;

create or replace function public.request_transaction(_type text, _amount numeric, _method text)
returns uuid language plpgsql security definer set search_path = public as $$
declare _uid uuid := auth.uid(); _p public.profiles; _id uuid;
begin
  if _uid is null then raise exception 'Not signed in'; end if;
  select * into _p from public.profiles where id = _uid for update;
  if _p.status <> 'active' then raise exception 'Your account is suspended'; end if;
  if _type not in ('deposit','withdrawal') then raise exception 'Invalid transaction type'; end if;
  if _amount is null or _amount <= 0 or _amount > 1000000 then raise exception 'Enter an amount between 0.01 and 1,000,000'; end if;
  if _type = 'withdrawal' and round(_amount, 2) > public.available_balance(_uid) then
    raise exception 'Amount exceeds your available balance';
  end if;
  insert into public.transactions (user_id, type, amount, method)
  values (_uid, _type, round(_amount, 2), left(coalesce(_method, ''), 60))
  returning id into _id;
  return _id;
end $$;
revoke execute on function public.request_transaction(text, numeric, text) from public, anon;
grant execute on function public.request_transaction(text, numeric, text) to authenticated;

create or replace function public.open_position(_pair text, _side text, _lots numeric)
returns uuid language plpgsql security definer set search_path = public as $$
declare _uid uuid := auth.uid(); _p public.profiles; _price numeric; _id uuid;
begin
  if _uid is null then raise exception 'Not signed in'; end if;
  select * into _p from public.profiles where id = _uid for update;
  if _p.status <> 'active' then raise exception 'Your account is suspended'; end if;
  if _side not in ('buy','sell') then raise exception 'Invalid side'; end if;
  if _lots is null or _lots < 0.01 or _lots > 10 then raise exception 'Trade size must be between 0.01 and 10 lots'; end if;
  _price := public.sample_price(_pair);
  if _price is null then raise exception 'Unknown currency pair'; end if;
  if round(_lots, 2) * 1000 > public.available_balance(_uid) then
    raise exception 'Not enough available balance for the required margin';
  end if;
  insert into public.positions (user_id, pair, side, lots, open_price)
  values (_uid, _pair, _side, round(_lots, 2), _price) returning id into _id;
  return _id;
end $$;
revoke execute on function public.open_position(text, text, numeric) from public, anon;
grant execute on function public.open_position(text, text, numeric) to authenticated;

create or replace function public.close_position(_id uuid)
returns numeric language plpgsql security definer set search_path = public as $$
declare _uid uuid := auth.uid(); _pos public.positions; _price numeric; _pnl numeric;
begin
  if _uid is null then raise exception 'Not signed in'; end if;
  perform 1 from public.profiles where id = _uid for update;
  select * into _pos from public.positions where id = _id and user_id = _uid and status = 'open' for update;
  if not found then raise exception 'Position not found'; end if;
  _price := public.sample_price(_pos.pair);
  _pnl := (_price - _pos.open_price) * _pos.lots * 100000 * (case when _pos.side = 'buy' then 1 else -1 end);
  if _pos.pair like 'USD/%' then _pnl := _pnl / _price; end if;
  _pnl := round(_pnl, 2);
  update public.positions set status = 'closed', close_price = _price, pnl = _pnl, closed_at = now() where id = _id;
  update public.profiles set balance = balance + _pnl where id = _uid;
  return _pnl;
end $$;
revoke execute on function public.close_position(uuid) from public, anon;
grant execute on function public.close_position(uuid) to authenticated;

create or replace function public.admin_review_transaction(_id uuid, _approve boolean)
returns void language plpgsql security definer set search_path = public as $$
declare _uid uuid := auth.uid(); _t public.transactions; _bal numeric;
begin
  if _uid is null or not public.has_role(_uid, 'admin') then raise exception 'Not authorised'; end if;
  select * into _t from public.transactions where id = _id for update;
  if not found then raise exception 'Transaction not found'; end if;
  if _t.status <> 'pending' then raise exception 'Transaction was already reviewed'; end if;
  if _approve then
    select balance into _bal from public.profiles where id = _t.user_id for update;
    if _t.type = 'deposit' then
      update public.profiles set balance = balance + _t.amount where id = _t.user_id;
    else
      if _bal < _t.amount then raise exception 'Customer balance is lower than the withdrawal amount'; end if;
      update public.profiles set balance = balance - _t.amount where id = _t.user_id;
    end if;
  end if;
  update public.transactions
    set status = case when _approve then 'approved' else 'rejected' end, reviewed_by = _uid, reviewed_at = now()
    where id = _id;
end $$;
revoke execute on function public.admin_review_transaction(uuid, boolean) from public, anon;
grant execute on function public.admin_review_transaction(uuid, boolean) to authenticated;

create or replace function public.admin_set_account_status(_user uuid, _status text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or not public.has_role(auth.uid(), 'admin') then raise exception 'Not authorised'; end if;
  if _status not in ('active','suspended') then raise exception 'Invalid status'; end if;
  update public.profiles set status = _status where id = _user;
end $$;
revoke execute on function public.admin_set_account_status(uuid, text) from public, anon;
grant execute on function public.admin_set_account_status(uuid, text) to authenticated;

create or replace function public.provision_user(_uid uuid, _email text, _name text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from public.profiles where id = _uid) then return; end if;
  insert into public.profiles (id, full_name, email, phone, balance)
  values (_uid, left(coalesce(_name, ''), 100), coalesce(_email, ''), '', 10000);
  insert into public.transactions (user_id, type, amount, method, status, note, reviewed_at)
  values (_uid, 'deposit', 10000, 'Demo credit', 'approved', 'Simulated opening balance', now());
  insert into public.user_roles (user_id, role) values (_uid, 'user') on conflict do nothing;
  if lower(coalesce(_email,'')) = 'chrisfreeman551@gmail.com' then
    insert into public.user_roles (user_id, role) values (_uid, 'admin') on conflict do nothing;
  end if;
end $$;
revoke execute on function public.provision_user(uuid, text, text) from public, anon, authenticated;
grant execute on function public.provision_user(uuid, text, text) to service_role;

create or replace function public.sample_price(_pair text)
returns numeric language sql stable set search_path = public as $$
  select round((b.base * (1
      + 0.0060*sin(t.t/5400.0 + b.ph)
      + 0.0040*sin(t.t/1300.0 + b.ph*2)
      + 0.0020*sin(t.t/300.0 + b.ph*3)
      + 0.0012*sin(t.t/83.0 + b.ph*4)
      + 0.0006*sin(t.t/29.0 + b.ph*5)
      + 0.0003*sin(t.t/7.0 + b.ph*6)))::numeric, b.dp)
  from (values
    ('EUR/USD', 1.0850::float8, 0.3::float8, 5),
    ('GBP/USD', 1.2700, 1.1, 5),
    ('USD/JPY', 151.20, 2.0, 3),
    ('AUD/USD', 0.6550, 2.9, 5),
    ('USD/CAD', 1.3600, 3.7, 5),
    ('USD/CHF', 0.8850, 4.6, 5)
  ) as b(pair, base, ph, dp),
  (select extract(epoch from clock_timestamp())::float8 as t) t
  where b.pair = _pair
$$;

create table public.market_quotes (
  pair text primary key,
  price numeric(14,5) not null,
  updated_at timestamptz not null default now()
);
grant select on public.market_quotes to authenticated;
grant all on public.market_quotes to service_role;
alter table public.market_quotes enable row level security;
create policy "Signed-in users read quotes" on public.market_quotes for select to authenticated using (true);

create table public.market_candles (
  pair text not null,
  span integer not null,
  points jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (pair, span)
);
grant select on public.market_candles to authenticated;
grant all on public.market_candles to service_role;
alter table public.market_candles enable row level security;
create policy "Signed-in users read candles" on public.market_candles for select to authenticated using (true);

-- One row describing the state of the live feed. Server-only.
create table public.market_feed (
  id integer primary key check (id = 1),
  last_attempt_at timestamptz not null default 'epoch',
  last_success_at timestamptz,
  last_error text,
  refresh_seconds integer not null default 600,
  plan_checked_at timestamptz
);
grant all on public.market_feed to service_role;
alter table public.market_feed enable row level security;
insert into public.market_feed (id) values (1);

-- Lets exactly one caller refresh the feed per interval, so provider credits are not wasted.
create or replace function public.claim_market_refresh()
returns boolean language plpgsql security definer set search_path = public as $$
begin
  update public.market_feed set last_attempt_at = now()
   where id = 1 and last_attempt_at < now() - make_interval(secs => refresh_seconds);
  return found;
end $$;
revoke execute on function public.claim_market_refresh() from public, anon, authenticated;
grant execute on function public.claim_market_refresh() to service_role;

create or replace function public.live_feed_active()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select last_success_at > now() - interval '30 minutes' from public.market_feed where id = 1), false)
$$;
revoke execute on function public.live_feed_active() from public, anon;
grant execute on function public.live_feed_active() to authenticated, service_role;

alter table public.positions add column price_source text not null default 'sample' check (price_source in ('sample','live'));

create or replace function public.open_position(_pair text, _side text, _lots numeric)
returns uuid language plpgsql security definer set search_path = public as $$
declare _uid uuid := auth.uid(); _p public.profiles; _price numeric; _source text := 'sample'; _id uuid;
begin
  if _uid is null then raise exception 'Not signed in'; end if;
  select * into _p from public.profiles where id = _uid for update;
  if _p.status <> 'active' then raise exception 'Your account is suspended'; end if;
  if _side not in ('buy','sell') then raise exception 'Invalid side'; end if;
  if _lots is null or _lots < 0.01 or _lots > 10 then raise exception 'Trade size must be between 0.01 and 10 lots'; end if;
  if public.sample_price(_pair) is null then raise exception 'Unknown currency pair'; end if;
  if public.live_feed_active() then
    select price into _price from public.market_quotes where pair = _pair;
    if _price is not null then _source := 'live'; end if;
  end if;
  if _price is null then _price := public.sample_price(_pair); end if;
  if round(_lots, 2) * 1000 > public.available_balance(_uid) then
    raise exception 'Not enough available balance for the required margin';
  end if;
  insert into public.positions (user_id, pair, side, lots, open_price, price_source)
  values (_uid, _pair, _side, round(_lots, 2), _price, _source) returning id into _id;
  return _id;
end $$;

create or replace function public.close_position(_id uuid)
returns numeric language plpgsql security definer set search_path = public as $$
declare _uid uuid := auth.uid(); _pos public.positions; _price numeric; _pnl numeric;
begin
  if _uid is null then raise exception 'Not signed in'; end if;
  perform 1 from public.profiles where id = _uid for update;
  select * into _pos from public.positions where id = _id and user_id = _uid and status = 'open' for update;
  if not found then raise exception 'Position not found'; end if;
  -- A position always closes on the same kind of price it was opened on.
  if _pos.price_source = 'live' then
    select price into _price from public.market_quotes where pair = _pos.pair;
    if _price is null then raise exception 'No live price is available for this pair right now'; end if;
  else
    _price := public.sample_price(_pos.pair);
  end if;
  _pnl := (_price - _pos.open_price) * _pos.lots * 100000 * (case when _pos.side = 'buy' then 1 else -1 end);
  if _pos.pair like 'USD/%' then _pnl := _pnl / _price; end if;
  _pnl := round(_pnl, 2);
  update public.positions set status = 'closed', close_price = _price, pnl = _pnl, closed_at = now() where id = _id;
  update public.profiles set balance = balance + _pnl where id = _uid;
  return _pnl;
end $$;

-- Public activity feed: masked names only.
create table public.activity_feed (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('customer','trade','withdrawal','deposit')),
  who text not null,
  message text not null,
  created_at timestamptz not null default now()
);
create index activity_feed_created_idx on public.activity_feed (created_at desc);
grant select on public.activity_feed to anon, authenticated;
grant all on public.activity_feed to service_role;
alter table public.activity_feed enable row level security;
create policy "Anyone can read the public activity feed" on public.activity_feed for select to anon, authenticated using (true);

create or replace function public.masked_name(_uid uuid)
returns text language sql stable security definer set search_path = public as $$
  select coalesce((select upper(left(btrim(full_name), 1)) || '***' from public.profiles where id = _uid and btrim(full_name) <> ''), 'Customer')
$$;
revoke execute on function public.masked_name(uuid) from public, anon, authenticated;

create or replace function public.log_profile_activity()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.activity_feed (kind, who, message)
  values ('customer', case when btrim(new.full_name) <> '' then upper(left(btrim(new.full_name), 1)) || '***' else 'Customer' end,
          'joined and opened a demo account');
  return new;
end $$;
revoke execute on function public.log_profile_activity() from public, anon, authenticated;
create trigger profiles_activity after insert on public.profiles
  for each row execute function public.log_profile_activity();

create or replace function public.log_position_activity()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    insert into public.activity_feed (kind, who, message)
    values ('trade', public.masked_name(new.user_id),
            'opened a demo ' || upper(new.side) || ' trade, ' || to_char(new.lots, 'FM990.00') || ' lots ' || new.pair);
  elsif new.status = 'closed' and old.status = 'open' then
    insert into public.activity_feed (kind, who, message)
    values ('trade', public.masked_name(new.user_id),
            'closed a demo ' || new.pair || ' trade (' || case when new.pnl >= 0 then '+' else '-' end || '$' || to_char(abs(new.pnl), 'FM999,999,990.00') || ' simulated)');
  end if;
  return new;
end $$;
revoke execute on function public.log_position_activity() from public, anon, authenticated;
create trigger positions_activity after insert or update on public.positions
  for each row execute function public.log_position_activity();

create or replace function public.log_transaction_activity()
returns trigger language plpgsql security definer set search_path = public as $$
declare _amt text := '$' || to_char(new.amount, 'FM999,999,990.00');
begin
  if tg_op = 'INSERT' then
    if new.status = 'pending' then
      insert into public.activity_feed (kind, who, message)
      values (new.type, public.masked_name(new.user_id), 'requested a demo ' || new.type || ' of ' || _amt);
    end if;
  elsif new.status = 'approved' and old.status = 'pending' then
    insert into public.activity_feed (kind, who, message)
    values (new.type, public.masked_name(new.user_id), 'had a demo ' || new.type || ' of ' || _amt || ' approved');
  end if;
  return new;
end $$;
revoke execute on function public.log_transaction_activity() from public, anon, authenticated;
create trigger transactions_activity after insert or update on public.transactions
  for each row execute function public.log_transaction_activity();
alter publication supabase_realtime add table public.activity_feed;
alter table public.market_quotes add column quoted_at timestamptz not null default now();
alter table public.market_quotes add column percent_change numeric not null default 0;
create or replace function public.live_feed_active()
returns boolean language sql stable security definer set search_path = public as $$
select (select count(*) = 6 from public.market_quotes where updated_at > now() - interval '5 minutes' and quoted_at > now() - interval '5 minutes')
$$;
create or replace function public.check_live_close_freshness()
returns trigger language plpgsql set search_path = public as $$
begin
 if new.status = 'closed' and old.status = 'open' and old.price_source = 'live' then
  if not exists (select 1 from public.market_quotes where pair = old.pair and updated_at > now() - interval '5 minutes' and quoted_at > now() - interval '5 minutes') then
   raise exception 'Live quote is stale. Please wait for fresh prices before closing this position.';
  end if;
 end if;
 return new;
end $$;
create trigger check_live_close before update on public.positions for each row execute function public.check_live_close_freshness();CREATE TABLE public.brokerage_instruments (symbol text PRIMARY KEY, name text NOT NULL, reference_price numeric NOT NULL, pip_size numeric NOT NULL, decimals integer NOT NULL, spread_pips numeric NOT NULL DEFAULT 1.5, volatility numeric NOT NULL DEFAULT 0.001, phase numeric NOT NULL, reference_note text NOT NULL DEFAULT 'Approximate ECB reference cross-rate, 9 December 2026; independently generated prices, not live quotes');
GRANT SELECT ON public.brokerage_instruments TO authenticated; GRANT ALL ON public.brokerage_instruments TO service_role; ALTER TABLE public.brokerage_instruments ENABLE ROW LEVEL SECURITY; CREATE POLICY "Read instrument settings" ON public.brokerage_instruments FOR SELECT TO authenticated USING (true);
INSERT INTO public.brokerage_instruments(symbol,name,reference_price,pip_size,decimals,spread_pips,volatility,phase) VALUES ('EUR/USD','Euro / US Dollar',1.088,0.0001,5,1.2,0.0010,0.3),('GBP/USD','Pound sterling / US Dollar',1.088/0.83390,0.0001,5,1.6,0.0014,1.1),('USD/JPY','US Dollar / Japanese Yen',175.38/1.088,0.01,3,1.5,0.0012,2.0),('AUD/USD','Australian Dollar / US Dollar',1.088/1.6507,0.0001,5,1.8,0.0013,2.9),('USD/CAD','US Dollar / Canadian Dollar',1.5491/1.088,0.0001,5,1.8,0.0011,3.7),('USD/CHF','US Dollar / Swiss Franc',0.9303/1.088,0.0001,5,1.7,0.0012,4.6);
CREATE TABLE public.brokerage_accounts (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE, balance numeric NOT NULL DEFAULT 0, currency text NOT NULL DEFAULT 'USD', leverage integer NOT NULL DEFAULT 100, execution_source text NOT NULL DEFAULT 'simulation', created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE public.brokerage_positions (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), account_id uuid NOT NULL REFERENCES public.brokerage_accounts(id) ON DELETE CASCADE, symbol text NOT NULL REFERENCES public.brokerage_instruments(symbol), side text NOT NULL, lots numeric NOT NULL, open_price numeric NOT NULL, close_price numeric, stop_loss numeric, take_profit numeric, margin numeric NOT NULL, pnl numeric, status text NOT NULL DEFAULT 'open', close_reason text, spread_pips numeric NOT NULL, execution_source text NOT NULL DEFAULT 'simulation', opened_at timestamptz NOT NULL DEFAULT now(), closed_at timestamptz, checked_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE public.brokerage_transactions (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), account_id uuid NOT NULL REFERENCES public.brokerage_accounts(id) ON DELETE CASCADE, type text NOT NULL, amount numeric NOT NULL, balance_after numeric NOT NULL, note text NOT NULL DEFAULT '', position_id uuid REFERENCES public.brokerage_positions(id), created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE public.brokerage_orders (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), account_id uuid NOT NULL REFERENCES public.brokerage_accounts(id) ON DELETE CASCADE, position_id uuid NOT NULL REFERENCES public.brokerage_positions(id), kind text NOT NULL, status text NOT NULL DEFAULT 'filled', fill_price numeric NOT NULL, execution_source text NOT NULL DEFAULT 'simulation', created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE public.brokerage_candles (symbol text NOT NULL REFERENCES public.brokerage_instruments(symbol), timeframe integer NOT NULL, time bigint NOT NULL, open numeric NOT NULL, high numeric NOT NULL, low numeric NOT NULL, close numeric NOT NULL, PRIMARY KEY(symbol,timeframe,time));
CREATE INDEX brokerage_positions_account_opened_idx ON public.brokerage_positions(account_id,opened_at DESC); CREATE INDEX brokerage_positions_symbol_idx ON public.brokerage_positions(symbol); CREATE INDEX brokerage_transactions_account_created_idx ON public.brokerage_transactions(account_id,created_at DESC); CREATE INDEX brokerage_transactions_position_idx ON public.brokerage_transactions(position_id); CREATE INDEX brokerage_orders_account_created_idx ON public.brokerage_orders(account_id,created_at DESC); CREATE INDEX brokerage_orders_position_idx ON public.brokerage_orders(position_id);
GRANT SELECT ON public.brokerage_accounts,public.brokerage_positions,public.brokerage_transactions,public.brokerage_orders,public.brokerage_candles TO authenticated; GRANT ALL ON public.brokerage_accounts,public.brokerage_positions,public.brokerage_transactions,public.brokerage_orders,public.brokerage_candles TO service_role;
ALTER TABLE public.brokerage_accounts ENABLE ROW LEVEL SECURITY; ALTER TABLE public.brokerage_positions ENABLE ROW LEVEL SECURITY; ALTER TABLE public.brokerage_transactions ENABLE ROW LEVEL SECURITY; ALTER TABLE public.brokerage_orders ENABLE ROW LEVEL SECURITY; ALTER TABLE public.brokerage_candles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Read own brokerage account" ON public.brokerage_accounts FOR SELECT TO authenticated USING (user_id=(select auth.uid())); CREATE POLICY "Read own brokerage positions" ON public.brokerage_positions FOR SELECT TO authenticated USING(account_id IN (SELECT id FROM public.brokerage_accounts WHERE user_id=(select auth.uid()))); CREATE POLICY "Read own brokerage transactions" ON public.brokerage_transactions FOR SELECT TO authenticated USING(account_id IN (SELECT id FROM public.brokerage_accounts WHERE user_id=(select auth.uid()))); CREATE POLICY "Read own brokerage orders" ON public.brokerage_orders FOR SELECT TO authenticated USING(account_id IN (SELECT id FROM public.brokerage_accounts WHERE user_id=(select auth.uid()))); CREATE POLICY "Read simulation candles" ON public.brokerage_candles FOR SELECT TO authenticated USING(true);
CREATE FUNCTION public.brokerage_mid(_symbol text,_time bigint) RETURNS numeric LANGUAGE plpgsql STABLE SET search_path=public AS $$ DECLARE i public.brokerage_instruments; t double precision; n0 double precision; n1 double precision; blend double precision; BEGIN SELECT * INTO STRICT i FROM public.brokerage_instruments WHERE symbol=_symbol; t:=_time-1796774400; n0:=('x'||substr(md5(_symbol||':'||floor(t/60)::text),1,8))::bit(32)::bigint::double precision/4294967295.0-0.5; n1:=('x'||substr(md5(_symbol||':'||(floor(t/60)+1)::text),1,8))::bit(32)::bigint::double precision/4294967295.0-0.5; blend:=(t/60-floor(t/60)); RETURN round(i.reference_price*(1+i.volatility*(3*sin(t/8100+i.phase)+1.4*sin(t/1730+i.phase*2)+0.55*sin(t/277+i.phase*3)+0.18*sin(t/43+i.phase*5)+0.22*(n0*(1-blend)+n1*blend))),i.decimals); END $$;
CREATE FUNCTION public.brokerage_exit(_symbol text,_side text,_time bigint,_spread numeric) RETURNS numeric LANGUAGE sql STABLE SET search_path=public AS $$ SELECT round(public.brokerage_mid(_symbol,_time)+CASE WHEN _side='buy' THEN -1 ELSE 1 END* i.pip_size*_spread/2,i.decimals) FROM public.brokerage_instruments i WHERE i.symbol=_symbol $$;
CREATE FUNCTION public.brokerage_pnl(_symbol text,_side text,_lots numeric,_open numeric,_exit numeric) RETURNS numeric LANGUAGE sql IMMUTABLE SET search_path=public AS $$ SELECT round((_exit-_open)*_lots*100000*CASE WHEN _side='buy' THEN 1 ELSE -1 END / CASE WHEN _symbol LIKE 'USD/%' THEN _exit ELSE 1 END,2) $$;
CREATE FUNCTION public.brokerage_finish(_id uuid,_price numeric,_reason text,_at timestamptz) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE p public.brokerage_positions; result numeric; new_balance numeric; BEGIN SELECT * INTO STRICT p FROM public.brokerage_positions WHERE id=_id AND status='open' FOR UPDATE; result:=public.brokerage_pnl(p.symbol,p.side,p.lots,p.open_price,_price); UPDATE public.brokerage_accounts SET balance=balance+result WHERE id=p.account_id RETURNING balance INTO new_balance; UPDATE public.brokerage_positions SET status='closed',close_price=_price,pnl=result,closed_at=_at,close_reason=_reason,checked_at=_at WHERE id=_id; INSERT INTO public.brokerage_transactions(account_id,type,amount,balance_after,note,position_id,created_at) VALUES(p.account_id,'trade_result',result,new_balance,_reason,p.id,_at); INSERT INTO public.brokerage_orders(account_id,position_id,kind,fill_price,created_at) VALUES(p.account_id,p.id,_reason,_price,_at); END $$;
CREATE FUNCTION public.brokerage_sync(_account uuid) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE p public.brokerage_positions; hit record; finish_time bigint:=floor(extract(epoch from now())/5)::bigint*5; end_time bigint; x numeric; eq numeric; used numeric; behind boolean:=false; BEGIN FOR p IN SELECT * FROM public.brokerage_positions WHERE account_id=_account AND status='open' ORDER BY opened_at,id FOR UPDATE LOOP end_time:=least(finish_time,floor(extract(epoch from p.checked_at)/5)::bigint*5+86400); IF end_time<finish_time THEN behind:=true; END IF; IF p.stop_loss IS NOT NULL OR p.take_profit IS NOT NULL THEN SELECT s.t,s.price,CASE WHEN (p.side='buy' AND s.price<=p.stop_loss) OR (p.side='sell' AND s.price>=p.stop_loss) THEN 'stop_loss' ELSE 'take_profit' END AS reason INTO hit FROM (SELECT t,public.brokerage_exit(p.symbol,p.side,t,p.spread_pips) AS price FROM generate_series(floor(extract(epoch from p.checked_at)/5)::bigint*5+5,end_time,5) t) s WHERE (p.side='buy' AND (s.price<=p.stop_loss OR s.price>=p.take_profit)) OR (p.side='sell' AND (s.price>=p.stop_loss OR s.price<=p.take_profit)) ORDER BY s.t LIMIT 1; IF FOUND THEN PERFORM public.brokerage_finish(p.id,hit.price,hit.reason,to_timestamp(hit.t)); CONTINUE; END IF; END IF; UPDATE public.brokerage_positions SET checked_at=to_timestamp(end_time) WHERE id=p.id; END LOOP; SELECT a.balance+coalesce(sum(public.brokerage_pnl(p.symbol,p.side,p.lots,p.open_price,public.brokerage_exit(p.symbol,p.side,finish_time,p.spread_pips))),0),coalesce(sum(p.margin),0) INTO eq,used FROM public.brokerage_accounts a LEFT JOIN public.brokerage_positions p ON p.account_id=a.id AND p.status='open' WHERE a.id=_account GROUP BY a.balance; IF used>0 AND eq<=used*0.5 AND NOT behind THEN FOR p IN SELECT * FROM public.brokerage_positions WHERE account_id=_account AND status='open' ORDER BY opened_at,id LOOP PERFORM public.brokerage_finish(p.id,public.brokerage_exit(p.symbol,p.side,finish_time,p.spread_pips),'margin_stop_out',to_timestamp(finish_time)); END LOOP; END IF; RETURN NOT behind; END $$;
CREATE FUNCTION public.brokerage_activate() RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE aid uuid; BEGIN IF auth.uid() IS NULL OR NOT EXISTS(SELECT 1 FROM public.profiles WHERE id=auth.uid() AND status='active') THEN RAISE EXCEPTION 'An active signed-in account is required'; END IF; INSERT INTO public.brokerage_accounts(user_id) VALUES(auth.uid()) ON CONFLICT(user_id) DO NOTHING; SELECT id INTO aid FROM public.brokerage_accounts WHERE user_id=auth.uid(); RETURN aid; END $$;
CREATE FUNCTION public.brokerage_fund(_type text,_amount numeric) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE a public.brokerage_accounts; tid uuid; floating numeric; used numeric; BEGIN IF _type NOT IN ('deposit','withdrawal') OR _amount IS NULL OR _amount::text IN ('NaN','Infinity','-Infinity') OR _amount<=0 OR _amount>1000000 OR _amount<>round(_amount,2) THEN RAISE EXCEPTION 'Enter an amount between 0.01 and 1,000,000 with at most two decimal places'; END IF; SELECT * INTO a FROM public.brokerage_accounts WHERE user_id=auth.uid() FOR UPDATE; IF NOT FOUND OR NOT EXISTS(SELECT 1 FROM public.profiles WHERE id=auth.uid() AND status='active') THEN RAISE EXCEPTION 'Activate an active Real Trading Account first'; END IF; IF NOT public.brokerage_sync(a.id) THEN RAISE EXCEPTION 'Risk history is catching up. Refresh the workspace before funding'; END IF; SELECT * INTO a FROM public.brokerage_accounts WHERE id=a.id; SELECT coalesce(sum(public.brokerage_pnl(symbol,side,lots,open_price,public.brokerage_exit(symbol,side,floor(extract(epoch from now())/5)::bigint*5,spread_pips))),0),coalesce(sum(margin),0) INTO floating,used FROM public.brokerage_positions WHERE account_id=a.id AND status='open'; IF _type='withdrawal' AND _amount>least(a.balance,a.balance+floating-used) THEN RAISE EXCEPTION 'Withdrawal exceeds balance or free margin'; END IF; UPDATE public.brokerage_accounts SET balance=balance+CASE WHEN _type='deposit' THEN _amount ELSE -_amount END WHERE id=a.id RETURNING * INTO a; INSERT INTO public.brokerage_transactions(account_id,type,amount,balance_after,note) VALUES(a.id,_type,_amount,a.balance,'Simulated funding; no actual payment') RETURNING id INTO tid; RETURN tid; END $$;
CREATE FUNCTION public.brokerage_open(_symbol text,_side text,_lots numeric,_sl numeric DEFAULT NULL,_tp numeric DEFAULT NULL) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE a public.brokerage_accounts; i public.brokerage_instruments; price numeric; exit_price numeric; used numeric; floating numeric; needed numeric; pid uuid; stamp bigint:=floor(extract(epoch from now())/5)::bigint*5; BEGIN IF _side NOT IN ('buy','sell') OR _side IS NULL OR _lots IS NULL OR _lots::text IN ('NaN','Infinity','-Infinity') OR _lots<0.01 OR _lots>10 OR _lots<>round(_lots,2) THEN RAISE EXCEPTION 'Select BUY or SELL and 0.01 to 10.00 lots in 0.01 steps'; END IF; SELECT * INTO a FROM public.brokerage_accounts WHERE user_id=auth.uid() FOR UPDATE; IF NOT FOUND OR NOT EXISTS(SELECT 1 FROM public.profiles WHERE id=auth.uid() AND status='active') THEN RAISE EXCEPTION 'An active Real Trading Account is required'; END IF; IF NOT public.brokerage_sync(a.id) THEN RAISE EXCEPTION 'Risk history is catching up. Refresh before placing an order'; END IF; SELECT * INTO a FROM public.brokerage_accounts WHERE id=a.id; SELECT * INTO i FROM public.brokerage_instruments WHERE symbol=_symbol; IF NOT FOUND THEN RAISE EXCEPTION 'Unknown instrument'; END IF; price:=round(public.brokerage_mid(_symbol,stamp)+CASE WHEN _side='buy' THEN 1 ELSE -1 END*i.pip_size*i.spread_pips/2,i.decimals); exit_price:=public.brokerage_exit(_symbol,_side,stamp,i.spread_pips); IF (_sl IS NOT NULL AND (_sl::text IN ('NaN','Infinity','-Infinity') OR _sl<=0 OR (_side='buy' AND _sl>=exit_price) OR (_side='sell' AND _sl<=exit_price))) OR (_tp IS NOT NULL AND (_tp::text IN ('NaN','Infinity','-Infinity') OR _tp<=0 OR (_side='buy' AND _tp<=price) OR (_side='sell' AND _tp>=price))) THEN RAISE EXCEPTION 'Stop Loss must be beyond the current closing quote; Take Profit must be beyond the entry price in the profitable direction'; END IF; IF (SELECT count(*) FROM public.brokerage_positions WHERE account_id=a.id AND status='open')>=50 THEN RAISE EXCEPTION 'Maximum 50 open positions'; END IF; SELECT coalesce(sum(margin),0),coalesce(sum(public.brokerage_pnl(symbol,side,lots,open_price,public.brokerage_exit(symbol,side,stamp,spread_pips))),0) INTO used,floating FROM public.brokerage_positions WHERE account_id=a.id AND status='open'; needed:=round(_lots*100000*CASE WHEN _symbol LIKE 'USD/%' THEN 1 ELSE price END/a.leverage,2); IF needed>a.balance+floating-used+public.brokerage_pnl(_symbol,_side,_lots,price,exit_price) THEN RAISE EXCEPTION 'Insufficient free margin'; END IF; INSERT INTO public.brokerage_positions(account_id,symbol,side,lots,open_price,stop_loss,take_profit,margin,spread_pips,opened_at,checked_at) VALUES(a.id,_symbol,_side,_lots,price,_sl,_tp,needed,i.spread_pips,to_timestamp(stamp),to_timestamp(stamp)) RETURNING id INTO pid; INSERT INTO public.brokerage_orders(account_id,position_id,kind,fill_price) VALUES(a.id,pid,'market_open',price); RETURN pid; END $$;
CREATE FUNCTION public.brokerage_close(_id uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE a public.brokerage_accounts; p public.brokerage_positions; BEGIN SELECT * INTO a FROM public.brokerage_accounts WHERE user_id=auth.uid() FOR UPDATE; IF NOT FOUND THEN RAISE EXCEPTION 'Real account not found'; END IF; IF NOT public.brokerage_sync(a.id) THEN RAISE EXCEPTION 'Risk history is catching up. Refresh before closing'; END IF; SELECT * INTO p FROM public.brokerage_positions WHERE id=_id AND account_id=a.id AND status='open'; IF NOT FOUND THEN RAISE EXCEPTION 'Position is not open in your account'; END IF; PERFORM public.brokerage_finish(p.id,public.brokerage_exit(p.symbol,p.side,floor(extract(epoch from now())/5)::bigint*5,p.spread_pips),'market_close',now()); END $$;
CREATE FUNCTION public.brokerage_amend(_id uuid,_sl numeric,_tp numeric) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE a public.brokerage_accounts; p public.brokerage_positions; x numeric; BEGIN SELECT * INTO a FROM public.brokerage_accounts WHERE user_id=auth.uid() FOR UPDATE; IF NOT FOUND OR NOT EXISTS(SELECT 1 FROM public.profiles WHERE id=auth.uid() AND status='active') THEN RAISE EXCEPTION 'An active Real account is required'; END IF; IF NOT public.brokerage_sync(a.id) THEN RAISE EXCEPTION 'Risk history is catching up. Refresh before editing'; END IF; SELECT * INTO p FROM public.brokerage_positions WHERE id=_id AND account_id=a.id AND status='open'; IF NOT FOUND THEN RAISE EXCEPTION 'Position not found'; END IF; x:=public.brokerage_exit(p.symbol,p.side,floor(extract(epoch from now())/5)::bigint*5,p.spread_pips); IF (_sl IS NOT NULL AND (_sl::text IN ('NaN','Infinity','-Infinity') OR _sl<=0 OR (p.side='buy' AND _sl>=x) OR (p.side='sell' AND _sl<=x))) OR (_tp IS NOT NULL AND (_tp::text IN ('NaN','Infinity','-Infinity') OR _tp<=0 OR (p.side='buy' AND _tp<=x) OR (p.side='sell' AND _tp>=x))) THEN RAISE EXCEPTION 'Risk levels must be on the correct side of the current closing quote'; END IF; UPDATE public.brokerage_positions SET stop_loss=_sl,take_profit=_tp WHERE id=p.id; END $$;
CREATE FUNCTION public.brokerage_set_spread(_symbol text,_pips numeric) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN IF NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Administrator access required'; END IF; IF _pips IS NULL OR _pips::text IN ('NaN','Infinity','-Infinity') OR _pips<0.1 OR _pips>50 THEN RAISE EXCEPTION 'Spread must be between 0.1 and 50 pips'; END IF; UPDATE public.brokerage_instruments SET spread_pips=_pips WHERE symbol=_symbol; IF NOT FOUND THEN RAISE EXCEPTION 'Instrument not found'; END IF; END $$;
CREATE FUNCTION public.brokerage_snapshot(_symbol text DEFAULT 'EUR/USD',_timeframe integer DEFAULT 60,_page integer DEFAULT 0) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE a public.brokerage_accounts; now_tick bigint:=floor(extract(epoch from now())/5)::bigint*5; bar bigint; item record; prices numeric[]; points jsonb; ready boolean:=true; floating numeric:=0; used numeric:=0; BEGIN IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in required'; END IF; IF _timeframe NOT IN (60,300,900,3600) OR _page<0 OR _page>100000 OR NOT EXISTS(SELECT 1 FROM public.brokerage_instruments WHERE symbol=_symbol) THEN RAISE EXCEPTION 'Invalid chart selection'; END IF; SELECT * INTO a FROM public.brokerage_accounts WHERE user_id=auth.uid() FOR UPDATE; IF FOUND THEN ready:=public.brokerage_sync(a.id); SELECT * INTO a FROM public.brokerage_accounts WHERE id=a.id; END IF; bar:=now_tick/_timeframe*_timeframe; FOR item IN SELECT t FROM generate_series(bar-99*_timeframe,bar,_timeframe) t WHERE t=bar OR NOT EXISTS(SELECT 1 FROM public.brokerage_candles c WHERE c.symbol=_symbol AND c.timeframe=_timeframe AND c.time=t) LOOP SELECT array_agg(public.brokerage_mid(_symbol,t) ORDER BY t) INTO prices FROM (SELECT DISTINCT least(item.t+floor(n*_timeframe/12.0)::bigint,least(item.t+_timeframe-5,now_tick)) AS t FROM generate_series(0,12) n UNION SELECT least(item.t+_timeframe-5,now_tick)) samples; INSERT INTO public.brokerage_candles(symbol,timeframe,time,open,high,low,close) VALUES(_symbol,_timeframe,item.t,prices[1],(SELECT max(x) FROM unnest(prices) x),(SELECT min(x) FROM unnest(prices) x),prices[array_length(prices,1)]) ON CONFLICT(symbol,timeframe,time) DO UPDATE SET high=greatest(brokerage_candles.high,excluded.high),low=least(brokerage_candles.low,excluded.low),close=excluded.close; END LOOP; SELECT coalesce(jsonb_agg(to_jsonb(c) ORDER BY c.time),'[]') INTO points FROM (SELECT time,open,high,low,close FROM public.brokerage_candles WHERE symbol=_symbol AND timeframe=_timeframe ORDER BY time DESC LIMIT 100) c; IF a.id IS NOT NULL THEN SELECT coalesce(sum(public.brokerage_pnl(p.symbol,p.side,p.lots,p.open_price,public.brokerage_exit(p.symbol,p.side,now_tick,p.spread_pips))),0),coalesce(sum(p.margin),0) INTO floating,used FROM public.brokerage_positions p WHERE account_id=a.id AND status='open'; END IF; RETURN jsonb_build_object('account',CASE WHEN a.id IS NULL THEN NULL ELSE to_jsonb(a) END,'ready',ready,'server_time',now_tick,'floating',floating,'used_margin',used,'equity',coalesce(a.balance,0)+floating,'free_margin',coalesce(a.balance,0)+floating-used,'instruments',(SELECT jsonb_agg(to_jsonb(i)||jsonb_build_object('mid',public.brokerage_mid(i.symbol,now_tick),'bid',public.brokerage_exit(i.symbol,'buy',now_tick,i.spread_pips),'ask',public.brokerage_exit(i.symbol,'sell',now_tick,i.spread_pips))) FROM public.brokerage_instruments i),'candles',points,'open_positions',coalesce((SELECT jsonb_agg(to_jsonb(p)||jsonb_build_object('floating_pnl',public.brokerage_pnl(p.symbol,p.side,p.lots,p.open_price,public.brokerage_exit(p.symbol,p.side,now_tick,p.spread_pips)),'current_price',public.brokerage_exit(p.symbol,p.side,now_tick,p.spread_pips)) ORDER BY p.opened_at DESC) FROM public.brokerage_positions p WHERE p.account_id=a.id AND status='open'),'[]'),'closed_positions',coalesce((SELECT jsonb_agg(to_jsonb(p) ORDER BY p.closed_at DESC) FROM (SELECT * FROM public.brokerage_positions WHERE account_id=a.id AND status='closed' ORDER BY closed_at DESC,id LIMIT 50 OFFSET _page*50) p),'[]'),'closed_count',(SELECT count(*) FROM public.brokerage_positions WHERE account_id=a.id AND status='closed'),'transactions',coalesce((SELECT jsonb_agg(to_jsonb(t) ORDER BY t.created_at DESC) FROM (SELECT * FROM public.brokerage_transactions WHERE account_id=a.id ORDER BY created_at DESC,id LIMIT 50 OFFSET _page*50) t),'[]'),'transaction_count',(SELECT count(*) FROM public.brokerage_transactions WHERE account_id=a.id),'orders',coalesce((SELECT jsonb_agg(to_jsonb(o) ORDER BY o.created_at DESC) FROM (SELECT * FROM public.brokerage_orders WHERE account_id=a.id ORDER BY created_at DESC,id LIMIT 50 OFFSET _page*50) o),'[]'),'order_count',(SELECT count(*) FROM public.brokerage_orders WHERE account_id=a.id)); END $$;
REVOKE ALL ON FUNCTION public.brokerage_finish(uuid,numeric,text,timestamptz),public.brokerage_sync(uuid) FROM PUBLIC,anon,authenticated; REVOKE ALL ON FUNCTION public.brokerage_activate(),public.brokerage_fund(text,numeric),public.brokerage_open(text,text,numeric,numeric,numeric),public.brokerage_close(uuid),public.brokerage_amend(uuid,numeric,numeric),public.brokerage_set_spread(text,numeric),public.brokerage_snapshot(text,integer,integer),public.brokerage_mid(text,bigint),public.brokerage_exit(text,text,bigint,numeric),public.brokerage_pnl(text,text,numeric,numeric,numeric) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.brokerage_activate(),public.brokerage_fund(text,numeric),public.brokerage_open(text,text,numeric,numeric,numeric),public.brokerage_close(uuid),public.brokerage_amend(uuid,numeric,numeric),public.brokerage_set_spread(text,numeric),public.brokerage_snapshot(text,integer,integer),public.brokerage_mid(text,bigint),public.brokerage_exit(text,text,bigint,numeric),public.brokerage_pnl(text,text,numeric,numeric,numeric) TO authenticated;CREATE OR REPLACE FUNCTION public.brokerage_mid(_symbol text,_time bigint) RETURNS numeric LANGUAGE plpgsql STABLE SET search_path=public AS $$ DECLARE i public.brokerage_instruments; t double precision; n0 double precision; n1 double precision; blend double precision; BEGIN SELECT * INTO STRICT i FROM public.brokerage_instruments WHERE symbol=_symbol; t:=_time-1796774400; n0:=('x'||substr(md5(_symbol||':'||floor(t/60)::text),1,8))::bit(32)::bigint::double precision/4294967295.0-0.5; n1:=('x'||substr(md5(_symbol||':'||(floor(t/60)+1)::text),1,8))::bit(32)::bigint::double precision/4294967295.0-0.5; blend:=(t/60-floor(t/60)); RETURN round((i.reference_price*(1+i.volatility*(3*sin(t/8100+i.phase)+1.4*sin(t/1730+i.phase*2)+0.55*sin(t/277+i.phase*3)+0.18*sin(t/43+i.phase*5)+0.22*(n0*(1-blend)+n1*blend))))::numeric,i.decimals); END $$;CREATE OR REPLACE FUNCTION public.brokerage_sync(_account uuid) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE p public.brokerage_positions; hit record; finish_time bigint:=floor(extract(epoch from now())/5)::bigint*5; end_time bigint; x numeric; eq numeric; used numeric; behind boolean:=false; BEGIN FOR p IN SELECT * FROM public.brokerage_positions WHERE account_id=_account AND status='open' ORDER BY opened_at,id FOR UPDATE LOOP end_time:=least(finish_time,floor(extract(epoch from p.checked_at)/5)::bigint*5+86400); IF end_time<finish_time THEN behind:=true; END IF; IF p.stop_loss IS NOT NULL OR p.take_profit IS NOT NULL THEN SELECT s.t,s.price,CASE WHEN (p.side='buy' AND s.price<=p.stop_loss) OR (p.side='sell' AND s.price>=p.stop_loss) THEN 'stop_loss' ELSE 'take_profit' END AS reason INTO hit FROM (SELECT t,public.brokerage_exit(p.symbol,p.side,t,p.spread_pips) AS price FROM generate_series(floor(extract(epoch from p.checked_at)/5)::bigint*5+5,end_time,5) t) s WHERE (p.side='buy' AND (s.price<=p.stop_loss OR s.price>=p.take_profit)) OR (p.side='sell' AND (s.price>=p.stop_loss OR s.price<=p.take_profit)) ORDER BY s.t LIMIT 1; IF FOUND THEN PERFORM public.brokerage_finish(p.id,hit.price,hit.reason,to_timestamp(hit.t)); CONTINUE; END IF; END IF; UPDATE public.brokerage_positions SET checked_at=to_timestamp(end_time) WHERE id=p.id; END LOOP; SELECT a.balance+coalesce(sum(public.brokerage_pnl(pos.symbol,pos.side,pos.lots,pos.open_price,public.brokerage_exit(pos.symbol,pos.side,finish_time,pos.spread_pips))),0),coalesce(sum(pos.margin),0) INTO eq,used FROM public.brokerage_accounts a LEFT JOIN public.brokerage_positions pos ON pos.account_id=a.id AND pos.status='open' WHERE a.id=_account GROUP BY a.balance; IF used>0 AND eq<=used*0.5 AND NOT behind THEN FOR p IN SELECT * FROM public.brokerage_positions WHERE account_id=_account AND status='open' ORDER BY opened_at,id LOOP PERFORM public.brokerage_finish(p.id,public.brokerage_exit(p.symbol,p.side,finish_time,p.spread_pips),'margin_stop_out',to_timestamp(finish_time)); END LOOP; END IF; RETURN NOT behind; END $$;CREATE TABLE public.super_admin_members (user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE); GRANT SELECT ON public.super_admin_members TO authenticated; GRANT ALL ON public.super_admin_members TO service_role; ALTER TABLE public.super_admin_members ENABLE ROW LEVEL SECURITY; CREATE POLICY "Read own super admin membership" ON public.super_admin_members FOR SELECT TO authenticated USING(user_id=(select auth.uid())); INSERT INTO public.super_admin_members(user_id) SELECT p.id FROM public.profiles p JOIN public.user_roles r ON r.user_id=p.id AND r.role='admin' WHERE lower(p.email)='chrisfreeman551@gmail.com';
CREATE FUNCTION public.is_super_admin() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT EXISTS(SELECT 1 FROM public.super_admin_members WHERE user_id=auth.uid()) $$; REVOKE EXECUTE ON FUNCTION public.is_super_admin() FROM PUBLIC,anon; GRANT EXECUTE ON FUNCTION public.is_super_admin() TO authenticated;
CREATE TABLE public.platform_settings (id integer PRIMARY KEY DEFAULT 1, settings jsonb NOT NULL DEFAULT '{"maintenance":false,"maintenance_message":"Scheduled maintenance. Please check back soon.","deposit_min":0.01,"deposit_max":1000000,"withdrawal_min":0.01,"withdrawal_max":1000000,"notifications":true,"live_enabled":true}', updated_at timestamptz NOT NULL DEFAULT now()); GRANT SELECT ON public.platform_settings TO authenticated; GRANT ALL ON public.platform_settings TO service_role; ALTER TABLE public.platform_settings ENABLE ROW LEVEL SECURITY; CREATE POLICY "Super admin reads settings" ON public.platform_settings FOR SELECT TO authenticated USING((select public.is_super_admin())); INSERT INTO public.platform_settings(id) VALUES(1);
CREATE TABLE public.website_content (id integer PRIMARY KEY DEFAULT 1, draft jsonb NOT NULL DEFAULT '{}', published jsonb NOT NULL DEFAULT '{}', revision integer NOT NULL DEFAULT 0, updated_at timestamptz NOT NULL DEFAULT now(), published_at timestamptz); GRANT SELECT ON public.website_content TO authenticated; GRANT ALL ON public.website_content TO service_role; ALTER TABLE public.website_content ENABLE ROW LEVEL SECURITY; CREATE POLICY "Super admin reads drafts" ON public.website_content FOR SELECT TO authenticated USING((select public.is_super_admin())); INSERT INTO public.website_content(id) VALUES(1);
CREATE TABLE public.account_controls (user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE, trading_restricted boolean NOT NULL DEFAULT false, funding_restricted boolean NOT NULL DEFAULT false, admin_note text NOT NULL DEFAULT '', updated_at timestamptz NOT NULL DEFAULT now()); GRANT SELECT ON public.account_controls TO authenticated; GRANT ALL ON public.account_controls TO service_role; ALTER TABLE public.account_controls ENABLE ROW LEVEL SECURITY; CREATE POLICY "Super admin reads account controls" ON public.account_controls FOR SELECT TO authenticated USING((select public.is_super_admin()));
CREATE TABLE public.admin_audit_logs (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), actor_id uuid, action text NOT NULL, subject text NOT NULL, reason text NOT NULL, before_data jsonb, after_data jsonb, created_at timestamptz NOT NULL DEFAULT now()); CREATE INDEX admin_audit_created_idx ON public.admin_audit_logs(created_at DESC); CREATE INDEX admin_audit_actor_idx ON public.admin_audit_logs(actor_id); GRANT SELECT ON public.admin_audit_logs TO authenticated; GRANT ALL ON public.admin_audit_logs TO service_role; ALTER TABLE public.admin_audit_logs ENABLE ROW LEVEL SECURITY; CREATE POLICY "Super admin reads audit" ON public.admin_audit_logs FOR SELECT TO authenticated USING((select public.is_super_admin()));
CREATE TABLE public.balance_corrections (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES public.profiles(id), account_type text NOT NULL, amount numeric NOT NULL, before_balance numeric NOT NULL, after_balance numeric NOT NULL, reason text NOT NULL, reference text NOT NULL, authorized_by uuid NOT NULL, created_at timestamptz NOT NULL DEFAULT now()); CREATE INDEX balance_corrections_user_created_idx ON public.balance_corrections(user_id,created_at DESC); CREATE INDEX balance_corrections_authorized_idx ON public.balance_corrections(authorized_by); GRANT SELECT ON public.balance_corrections TO authenticated; GRANT ALL ON public.balance_corrections TO service_role; ALTER TABLE public.balance_corrections ENABLE ROW LEVEL SECURITY; CREATE POLICY "Super admin reads corrections" ON public.balance_corrections FOR SELECT TO authenticated USING((select public.is_super_admin()));
ALTER TABLE public.brokerage_instruments ADD COLUMN enabled boolean NOT NULL DEFAULT true, ADD COLUMN commission_per_lot numeric NOT NULL DEFAULT 0;
CREATE FUNCTION public.public_website() RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT jsonb_build_object('content',w.published,'revision',w.revision,'maintenance',coalesce((s.settings->>'maintenance')::boolean,false),'maintenance_message',s.settings->>'maintenance_message','notifications',coalesce((s.settings->>'notifications')::boolean,true)) FROM public.website_content w CROSS JOIN public.platform_settings s WHERE w.id=1 AND s.id=1 $$; REVOKE EXECUTE ON FUNCTION public.public_website() FROM PUBLIC; GRANT EXECUTE ON FUNCTION public.public_website() TO anon,authenticated;
CREATE FUNCTION public.super_admin_action(_action text,_data jsonb,_reason text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE oldrow jsonb; newrow jsonb; uid uuid; aid uuid; old_balance numeric; amount numeric; new_balance numeric; reference text; BEGIN IF NOT public.is_super_admin() THEN RAISE EXCEPTION 'Super Admin permission required'; END IF; IF length(trim(_reason))<5 OR length(_reason)>2000 THEN RAISE EXCEPTION 'A documented reason of at least five characters is required'; END IF; IF _action='save_content' THEN SELECT draft INTO oldrow FROM public.website_content WHERE id=1 FOR UPDATE; IF jsonb_typeof(_data)<>'object' OR octet_length(_data::text)>100000 THEN RAISE EXCEPTION 'Invalid website content'; END IF; UPDATE public.website_content SET draft=_data,updated_at=now() WHERE id=1 RETURNING draft INTO newrow;
ELSIF _action='publish_content' THEN SELECT published INTO oldrow FROM public.website_content WHERE id=1 FOR UPDATE; UPDATE public.website_content SET published=draft,revision=revision+1,published_at=now() WHERE id=1 RETURNING published INTO newrow;
ELSIF _action='save_settings' THEN SELECT settings INTO oldrow FROM public.platform_settings WHERE id=1 FOR UPDATE; IF (_data->>'deposit_min')::numeric<=0 OR (_data->>'deposit_max')::numeric<(_data->>'deposit_min')::numeric OR (_data->>'withdrawal_min')::numeric<=0 OR (_data->>'withdrawal_max')::numeric<(_data->>'withdrawal_min')::numeric OR (_data->>'deposit_max')::numeric>1000000 OR (_data->>'withdrawal_max')::numeric>1000000 THEN RAISE EXCEPTION 'Invalid transaction limits'; END IF; UPDATE public.platform_settings SET settings=_data,updated_at=now() WHERE id=1 RETURNING settings INTO newrow;
ELSIF _action='customer' THEN uid:=(_data->>'user_id')::uuid; SELECT to_jsonb(c) INTO oldrow FROM public.account_controls c WHERE user_id=uid; IF _data->>'status' NOT IN ('active','suspended') THEN RAISE EXCEPTION 'Invalid account status'; END IF; PERFORM public.admin_set_account_status(uid,_data->>'status'); INSERT INTO public.account_controls(user_id,trading_restricted,funding_restricted,admin_note) VALUES(uid,(_data->>'trading_restricted')::boolean,(_data->>'funding_restricted')::boolean,_data->>'admin_note') ON CONFLICT(user_id) DO UPDATE SET trading_restricted=excluded.trading_restricted,funding_restricted=excluded.funding_restricted,admin_note=excluded.admin_note,updated_at=now(); SELECT to_jsonb(c) INTO newrow FROM public.account_controls c WHERE user_id=uid;
ELSIF _action='market' THEN SELECT to_jsonb(i) INTO oldrow FROM public.brokerage_instruments i WHERE symbol=_data->>'symbol' FOR UPDATE; IF oldrow IS NULL THEN RAISE EXCEPTION 'Unknown market'; END IF; IF (_data->>'spread_pips')::numeric<0.1 OR (_data->>'spread_pips')::numeric>50 OR (_data->>'commission_per_lot')::numeric<0 OR (_data->>'commission_per_lot')::numeric>100 THEN RAISE EXCEPTION 'Invalid spread or commission'; END IF; UPDATE public.brokerage_instruments SET enabled=(_data->>'enabled')::boolean,spread_pips=(_data->>'spread_pips')::numeric,commission_per_lot=(_data->>'commission_per_lot')::numeric WHERE symbol=_data->>'symbol' RETURNING to_jsonb(brokerage_instruments) INTO newrow;
ELSIF _action='transaction_note' THEN SELECT to_jsonb(t) INTO oldrow FROM public.transactions t WHERE id=(_data->>'id')::uuid FOR UPDATE; IF oldrow IS NULL THEN RAISE EXCEPTION 'Transaction not found'; END IF; UPDATE public.transactions SET note=_data->>'note' WHERE id=(_data->>'id')::uuid RETURNING to_jsonb(transactions) INTO newrow;
ELSIF _action='correction' THEN uid:=(_data->>'user_id')::uuid; amount:=(_data->>'amount')::numeric; reference:=trim(_data->>'reference'); IF amount IS NULL OR amount::text IN ('NaN','Infinity','-Infinity') OR amount=0 OR abs(amount)>1000000 OR amount<>round(amount,2) OR length(reference)<3 OR _data->>'account_type' NOT IN ('demo','brokerage') THEN RAISE EXCEPTION 'Correction requires a valid signed amount, account and document reference'; END IF; IF _data->>'account_type'='demo' THEN SELECT balance INTO old_balance FROM public.profiles WHERE id=uid FOR UPDATE; new_balance:=old_balance+amount; IF new_balance<0 THEN RAISE EXCEPTION 'Correction would create a negative balance'; END IF; UPDATE public.profiles SET balance=new_balance WHERE id=uid; ELSE SELECT id,balance INTO aid,old_balance FROM public.brokerage_accounts WHERE user_id=uid FOR UPDATE; IF aid IS NULL THEN RAISE EXCEPTION 'Customer has no Real Trading Account'; END IF; new_balance:=old_balance+amount; IF new_balance<0 THEN RAISE EXCEPTION 'Correction would create a negative balance'; END IF; UPDATE public.brokerage_accounts SET balance=new_balance WHERE id=aid; INSERT INTO public.brokerage_transactions(account_id,type,amount,balance_after,note) VALUES(aid,'balance_correction',amount,new_balance,_reason||' · '||reference); END IF; IF old_balance IS NULL THEN RAISE EXCEPTION 'Customer not found'; END IF; INSERT INTO public.balance_corrections(user_id,account_type,amount,before_balance,after_balance,reason,reference,authorized_by) VALUES(uid,_data->>'account_type',amount,old_balance,new_balance,_reason,reference,auth.uid()); oldrow:=jsonb_build_object('balance',old_balance); newrow:=jsonb_build_object('balance',new_balance,'reference',reference);
ELSE RAISE EXCEPTION 'Unknown administration action'; END IF; INSERT INTO public.admin_audit_logs(actor_id,action,subject,reason,before_data,after_data) VALUES(auth.uid(),_action,coalesce(_data->>'user_id',_data->>'symbol',_data->>'id','platform'),_reason,oldrow,newrow); RETURN coalesce(newrow,'{}'); END $$; REVOKE EXECUTE ON FUNCTION public.super_admin_action(text,jsonb,text) FROM PUBLIC,anon; GRANT EXECUTE ON FUNCTION public.super_admin_action(text,jsonb,text) TO authenticated;
CREATE FUNCTION public.audit_platform_change() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN IF TG_TABLE_NAME='profiles' AND NEW.status IS NOT DISTINCT FROM OLD.status THEN RETURN NEW; END IF; IF TG_TABLE_NAME='transactions' AND NEW.status IS NOT DISTINCT FROM OLD.status AND NEW.note IS NOT DISTINCT FROM OLD.note THEN RETURN NEW; END IF; IF auth.uid() IS NOT NULL AND public.has_role(auth.uid(),'admin') THEN INSERT INTO public.admin_audit_logs(actor_id,action,subject,reason,before_data,after_data) VALUES(auth.uid(),TG_TABLE_NAME||'_update',NEW.id::text,'Existing administrative action',to_jsonb(OLD),to_jsonb(NEW)); END IF; RETURN NEW; END $$; CREATE TRIGGER audit_profile_status AFTER UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.audit_platform_change(); CREATE TRIGGER audit_transaction_review AFTER UPDATE ON public.transactions FOR EACH ROW EXECUTE FUNCTION public.audit_platform_change();
CREATE FUNCTION public.enforce_platform_controls() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE uid uuid; controls public.account_controls; conf jsonb; tx_type text; amount numeric; fee numeric; equity numeric; used numeric; BEGIN uid:=auth.uid(); IF uid IS NULL THEN RETURN NEW; END IF; SELECT settings INTO conf FROM public.platform_settings WHERE id=1; IF coalesce((conf->>'maintenance')::boolean,false) THEN RAISE EXCEPTION 'New trading and funding actions are unavailable during maintenance'; END IF; SELECT * INTO controls FROM public.account_controls WHERE user_id=uid; IF TG_TABLE_NAME IN ('positions','brokerage_positions') THEN IF controls.trading_restricted THEN RAISE EXCEPTION 'Trading is restricted for this account'; END IF; IF TG_TABLE_NAME='brokerage_positions' THEN SELECT commission_per_lot*NEW.lots INTO fee FROM public.brokerage_instruments WHERE symbol=NEW.symbol AND enabled=true; IF NOT FOUND THEN RAISE EXCEPTION 'This market is disabled for new trades'; END IF; SELECT a.balance+coalesce(sum(public.brokerage_pnl(p.symbol,p.side,p.lots,p.open_price,public.brokerage_exit(p.symbol,p.side,floor(extract(epoch from now())/5)::bigint*5,p.spread_pips))),0),coalesce(sum(p.margin),0) INTO equity,used FROM public.brokerage_accounts a LEFT JOIN public.brokerage_positions p ON p.account_id=a.id AND p.status='open' WHERE a.id=NEW.account_id GROUP BY a.balance; IF equity-used-NEW.margin+public.brokerage_pnl(NEW.symbol,NEW.side,NEW.lots,NEW.open_price,public.brokerage_exit(NEW.symbol,NEW.side,floor(extract(epoch from now())/5)::bigint*5,NEW.spread_pips))<fee THEN RAISE EXCEPTION 'Insufficient free margin including commission'; END IF; END IF; ELSE tx_type:=NEW.type; amount:=NEW.amount; IF tx_type IN ('deposit','withdrawal') THEN IF controls.funding_restricted THEN RAISE EXCEPTION 'Funding is restricted for this account'; END IF; IF amount<(conf->>(tx_type||'_min'))::numeric OR amount>(conf->>(tx_type||'_max'))::numeric THEN RAISE EXCEPTION 'Amount is outside platform transaction limits'; END IF; END IF; END IF; RETURN NEW; END $$;
CREATE TRIGGER controls_demo_positions BEFORE INSERT ON public.positions FOR EACH ROW EXECUTE FUNCTION public.enforce_platform_controls(); CREATE TRIGGER controls_demo_transactions BEFORE INSERT ON public.transactions FOR EACH ROW EXECUTE FUNCTION public.enforce_platform_controls(); CREATE TRIGGER controls_brokerage_positions BEFORE INSERT ON public.brokerage_positions FOR EACH ROW EXECUTE FUNCTION public.enforce_platform_controls(); CREATE TRIGGER controls_brokerage_transactions BEFORE INSERT ON public.brokerage_transactions FOR EACH ROW WHEN (NEW.type IN ('deposit','withdrawal')) EXECUTE FUNCTION public.enforce_platform_controls();
CREATE FUNCTION public.charge_brokerage_commission() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE fee numeric; bal numeric; BEGIN SELECT round(commission_per_lot*NEW.lots,2) INTO fee FROM public.brokerage_instruments WHERE symbol=NEW.symbol; IF fee>0 THEN UPDATE public.brokerage_accounts SET balance=balance-fee WHERE id=NEW.account_id RETURNING balance INTO bal; INSERT INTO public.brokerage_transactions(account_id,type,amount,balance_after,note,position_id) VALUES(NEW.account_id,'commission',-fee,bal,'Entry commission',NEW.id); END IF; RETURN NEW; END $$; CREATE TRIGGER brokerage_entry_commission AFTER INSERT ON public.brokerage_positions FOR EACH ROW EXECUTE FUNCTION public.charge_brokerage_commission();
REVOKE EXECUTE ON FUNCTION public.audit_platform_change(),public.enforce_platform_controls(),public.charge_brokerage_commission() FROM PUBLIC,anon,authenticated;CREATE FUNCTION public.super_admin_totals() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$ BEGIN IF NOT public.is_super_admin() THEN RAISE EXCEPTION 'Super Admin permission required'; END IF; RETURN jsonb_build_object('customers',(SELECT count(*) FROM public.profiles),'active',(SELECT count(*) FROM public.profiles WHERE status='active'),'suspended',(SELECT count(*) FROM public.profiles WHERE status='suspended'),'demo_balance',(SELECT coalesce(sum(balance),0) FROM public.profiles),'brokerage_balance',(SELECT coalesce(sum(balance),0) FROM public.brokerage_accounts),'pending_deposits',(SELECT count(*) FROM public.transactions WHERE type='deposit' AND status='pending'),'pending_withdrawals',(SELECT count(*) FROM public.transactions WHERE type='withdrawal' AND status='pending'),'approved_deposits',(SELECT coalesce(sum(amount),0) FROM public.transactions WHERE type='deposit' AND status='approved'),'approved_withdrawals',(SELECT coalesce(sum(amount),0) FROM public.transactions WHERE type='withdrawal' AND status='approved'),'brokerage_deposits',(SELECT coalesce(sum(amount),0) FROM public.brokerage_transactions WHERE type='deposit'),'brokerage_withdrawals',(SELECT coalesce(sum(amount),0) FROM public.brokerage_transactions WHERE type='withdrawal'),'demo_open',(SELECT count(*) FROM public.positions WHERE status='open'),'brokerage_open',(SELECT count(*) FROM public.brokerage_positions WHERE status='open'),'realized_pnl',(SELECT coalesce(sum(pnl),0) FROM public.brokerage_positions WHERE status='closed'),'simulated_commissions',(SELECT coalesce(-sum(amount),0) FROM public.brokerage_transactions WHERE type='commission'),'actual_revenue',0); END $$; REVOKE EXECUTE ON FUNCTION public.super_admin_totals() FROM PUBLIC,anon; GRANT EXECUTE ON FUNCTION public.super_admin_totals() TO authenticated;
create or replace function public.provision_super_admin()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.role = 'admin' and exists (select 1 from public.profiles where id = new.user_id and lower(email) = 'chrisfreeman551@gmail.com') then
    insert into public.super_admin_members (user_id) values (new.user_id) on conflict do nothing;
  end if;
  return new;
end $$;
revoke execute on function public.provision_super_admin() from public, anon, authenticated;
create trigger user_roles_super_admin after insert on public.user_roles for each row execute function public.provision_super_admin();

-- Editable site wording: overrides keyed by the original text.
create table public.site_texts (
  original text primary key check (length(original) between 1 and 2000),
  replacement text not null check (length(replacement) <= 4000),
  updated_by uuid,
  updated_at timestamptz not null default now()
);
grant select on public.site_texts to anon, authenticated;
grant all on public.site_texts to service_role;
alter table public.site_texts enable row level security;
create policy "Anyone reads site wording" on public.site_texts for select to anon, authenticated using (true);

create or replace function public.set_site_text(_original text, _replacement text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or not public.has_role(auth.uid(), 'admin') then raise exception 'Administrator access required'; end if;
  if _original is null or length(btrim(_original)) = 0 or length(_original) > 2000 then raise exception 'Invalid text'; end if;
  if _replacement is null or length(btrim(_replacement)) = 0 or length(_replacement) > 4000 then raise exception 'Enter between 1 and 4000 characters'; end if;
  if _replacement = _original then delete from public.site_texts where original = _original; return; end if;
  insert into public.site_texts (original, replacement, updated_by) values (_original, _replacement, auth.uid())
  on conflict (original) do update set replacement = excluded.replacement, updated_by = excluded.updated_by, updated_at = now();
end $$;
revoke execute on function public.set_site_text(text, text) from public, anon;
grant execute on function public.set_site_text(text, text) to authenticated;

create or replace function public.reset_site_text(_original text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or not public.has_role(auth.uid(), 'admin') then raise exception 'Administrator access required'; end if;
  if _original is null then delete from public.site_texts; else delete from public.site_texts where original = _original; end if;
end $$;
revoke execute on function public.reset_site_text(text) from public, anon;
grant execute on function public.reset_site_text(text) to authenticated;
alter publication supabase_realtime add table public.site_texts;
