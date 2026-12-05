-- Admin dashboard authorization and profile provisioning.
-- Customer accounts can never grant themselves the admin role.

create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

create or replace function private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = (select auth.uid())
      and p.role = 'admin'
  );
$$;

revoke all on function private.is_admin() from public, anon;
grant execute on function private.is_admin() to authenticated;

create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'),
    'customer'
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

revoke all on function private.handle_new_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- Backfill users who registered before the profile trigger existed.
insert into public.profiles (id, display_name, role)
select
  u.id,
  coalesce(u.raw_user_meta_data ->> 'full_name', u.raw_user_meta_data ->> 'name'),
  'customer'
from auth.users u
on conflict (id) do nothing;

-- The previous own-row UPDATE policy would allow a user to change their own
-- role column. Profile edits currently use Auth metadata, so table updates
-- are not needed by the customer application.
drop policy if exists profiles_update_own on public.profiles;
revoke insert, update, delete on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;

drop policy if exists profiles_select_admin on public.profiles;
create policy profiles_select_admin
  on public.profiles for select to authenticated
  using (private.is_admin());

grant select, insert, update, delete on public.services to authenticated;
drop policy if exists services_admin_manage on public.services;
create policy services_admin_manage
  on public.services for all to authenticated
  using (private.is_admin())
  with check (private.is_admin());

grant select on public.wallet_transactions, public.otp_orders, public.payment_events to authenticated;

drop policy if exists wallet_admin_read on public.wallet_transactions;
create policy wallet_admin_read
  on public.wallet_transactions for select to authenticated
  using (private.is_admin());

drop policy if exists orders_admin_read on public.otp_orders;
create policy orders_admin_read
  on public.otp_orders for select to authenticated
  using (private.is_admin());

drop policy if exists payment_events_admin_read on public.payment_events;
create policy payment_events_admin_read
  on public.payment_events for select to authenticated
  using (private.is_admin());
