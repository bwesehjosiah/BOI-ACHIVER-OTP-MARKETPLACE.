-- Temp Number USA reseller integration.
-- Provider credentials remain server-side. Customer wallet reservations and
-- provider order lifecycle changes are performed only by the trusted backend.

alter table public.otp_orders
  add column if not exists provider_service_id text,
  add column if not exists provider_cost_kobo bigint,
  add column if not exists provider_request_id text,
  add column if not exists provider_request_body jsonb,
  add column if not exists idempotency_key text,
  add column if not exists phone_number text,
  add column if not exists sms_code text,
  add column if not exists markup_bps integer not null default 2000;

create unique index if not exists otp_orders_user_idempotency_key
  on public.otp_orders(user_id, idempotency_key)
  where idempotency_key is not null;

create index if not exists otp_orders_provider_status
  on public.otp_orders(provider_order_id, status);

create or replace function public.reserve_temp_number_order(
  p_user_id uuid,
  p_service_code text,
  p_service_name text,
  p_provider_cost_kobo bigint,
  p_customer_amount_kobo bigint,
  p_idempotency_key text,
  p_provider_request_body jsonb
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order public.otp_orders%rowtype;
  v_service_id uuid;
  v_balance bigint;
begin
  if coalesce(current_setting('request.jwt.claim.role', true), '') <> 'service_role' then
    raise exception 'forbidden';
  end if;
  if p_user_id is null
    or p_service_code is null or length(p_service_code) not between 1 and 100
    or p_service_name is null or length(p_service_name) not between 1 and 120
    or p_provider_cost_kobo is null or p_provider_cost_kobo <= 0
    or p_customer_amount_kobo is null
    or p_customer_amount_kobo <> ((p_provider_cost_kobo * 120 + 99) / 100)
    or p_idempotency_key is null
    or p_idempotency_key !~ '^[A-Za-z0-9_.:-]{8,128}$'
    or p_provider_request_body is null
    or jsonb_typeof(p_provider_request_body) <> 'object'
    or coalesce(p_provider_request_body ->> 'service', '') <> p_service_code then
    raise exception 'invalid_order_request';
  end if;

  select * into v_order
  from public.otp_orders
  where user_id = p_user_id and idempotency_key = p_idempotency_key
  for update;

  if found then
    if v_order.provider_service_id <> p_service_code
      or v_order.provider_request_body <> p_provider_request_body then
      raise exception 'idempotency_conflict';
    end if;
    return jsonb_build_object(
      'id', v_order.id,
      'status', v_order.status,
      'provider_order_id', v_order.provider_order_id,
      'provider_request_body', v_order.provider_request_body,
      'service_name', (select s.name from public.services s where s.id = v_order.service_id),
      'phone_number', v_order.phone_number,
      'amount_kobo', v_order.amount_kobo
    );
  end if;

  perform 1 from public.profiles where id = p_user_id for update;
  if not found then raise exception 'customer_profile_not_found'; end if;

  select coalesce(sum(
    case
      when type in ('credit', 'refund') and status = 'completed' then amount_kobo
      when type = 'debit' and status in ('pending', 'completed') then -amount_kobo
      else 0
    end
  ), 0)::bigint
  into v_balance
  from public.wallet_transactions
  where user_id = p_user_id;

  if v_balance < p_customer_amount_kobo then
    raise exception 'insufficient_wallet_balance';
  end if;

  insert into public.services(
    provider_code, provider_service_id, name, country_code, price_kobo, is_active
  )
  values (
    'temp-number', p_service_code, p_service_name, 'US', p_customer_amount_kobo, true
  )
  on conflict (provider_code, provider_service_id, country_code)
  do update set name = excluded.name, price_kobo = excluded.price_kobo, is_active = true
  returning id into v_service_id;

  insert into public.otp_orders(
    user_id, service_id, status, amount_kobo, currency,
    provider_service_id, provider_cost_kobo, provider_request_body,
    idempotency_key, markup_bps
  )
  values (
    p_user_id, v_service_id, 'created', p_customer_amount_kobo, 'NGN',
    p_service_code, p_provider_cost_kobo, p_provider_request_body,
    p_idempotency_key, 2000
  )
  returning * into v_order;

  insert into public.wallet_transactions(
    user_id, type, amount_kobo, currency, status, reference, description
  )
  values (
    p_user_id, 'debit', p_customer_amount_kobo, 'NGN', 'pending',
    'otp-order:' || v_order.id::text,
    'Reserved for USA SMS order ' || v_order.id::text
  );

  return jsonb_build_object(
    'id', v_order.id,
    'status', v_order.status,
    'provider_order_id', v_order.provider_order_id,
    'provider_request_body', v_order.provider_request_body,
    'service_name', p_service_name,
    'phone_number', v_order.phone_number,
    'amount_kobo', v_order.amount_kobo
  );
end;
$$;

create or replace function public.complete_temp_number_order(
  p_order_id uuid,
  p_provider_order_id text,
  p_phone_number text,
  p_provider_request_id text,
  p_expires_at timestamptz,
  p_status text,
  p_sms_code text
) returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_updated integer;
begin
  if coalesce(current_setting('request.jwt.claim.role', true), '') <> 'service_role' then
    raise exception 'forbidden';
  end if;
  if p_status not in ('pending', 'received') or p_provider_order_id is null or p_phone_number is null then
    raise exception 'invalid_provider_order';
  end if;

  update public.otp_orders
  set provider_order_id = p_provider_order_id,
      phone_number = p_phone_number,
      provider_request_id = p_provider_request_id,
      expires_at = p_expires_at,
      sms_code = p_sms_code,
      status = p_status,
      updated_at = now()
  where id = p_order_id and status in ('created', 'pending');

  get diagnostics v_updated = row_count;
  if v_updated = 0 then return false; end if;

  update public.wallet_transactions
  set status = 'completed'
  where reference = 'otp-order:' || p_order_id::text and type = 'debit' and status = 'pending';

  return true;
end;
$$;

create or replace function public.mark_temp_number_order_pending(
  p_order_id uuid,
  p_request_id text
) returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_updated integer;
begin
  if coalesce(current_setting('request.jwt.claim.role', true), '') <> 'service_role' then
    raise exception 'forbidden';
  end if;
  update public.otp_orders
  set status = 'pending',
      provider_request_id = coalesce(p_request_id, provider_request_id),
      updated_at = now()
  where id = p_order_id and status in ('created', 'pending');
  get diagnostics v_updated = row_count;
  return v_updated > 0;
end;
$$;

create or replace function public.fail_temp_number_order(p_order_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_updated integer;
begin
  if coalesce(current_setting('request.jwt.claim.role', true), '') <> 'service_role' then
    raise exception 'forbidden';
  end if;
  update public.otp_orders
  set status = 'failed', updated_at = now()
  where id = p_order_id and status in ('created', 'pending') and provider_order_id is null;
  get diagnostics v_updated = row_count;
  if v_updated > 0 then
    update public.wallet_transactions
    set status = 'reversed'
    where reference = 'otp-order:' || p_order_id::text and type = 'debit' and status = 'pending';
  end if;
  return v_updated > 0;
end;
$$;

create or replace function public.sync_temp_number_order_status(
  p_order_id uuid,
  p_status text,
  p_sms_code text,
  p_expires_at timestamptz,
  p_refunded boolean
) returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid;
  v_amount bigint;
  v_existing_sms_code text;
  v_updated integer;
  v_status text;
begin
  if coalesce(current_setting('request.jwt.claim.role', true), '') <> 'service_role' then
    raise exception 'forbidden';
  end if;
  if p_status not in ('pending', 'received', 'expired', 'cancelled', 'refunded') then
    raise exception 'invalid_order_status';
  end if;

  select user_id, amount_kobo, sms_code into v_user_id, v_amount, v_existing_sms_code
  from public.otp_orders where id = p_order_id for update;
  if not found then return false; end if;

  if exists (
    select 1 from public.otp_orders
    where id = p_order_id and status in ('received', 'expired', 'cancelled', 'refunded', 'failed')
  ) then
    return true;
  end if;

  v_status := case
    when p_refunded and p_sms_code is null and v_existing_sms_code is null then 'refunded'
    else p_status
  end;

  update public.otp_orders
  set status = v_status,
      sms_code = coalesce(p_sms_code, sms_code),
      expires_at = coalesce(p_expires_at, expires_at),
      updated_at = now()
  where id = p_order_id;
  get diagnostics v_updated = row_count;

  if p_refunded and p_sms_code is null and v_existing_sms_code is null then
    update public.wallet_transactions
    set status = 'reversed'
    where reference = 'otp-order:' || p_order_id::text and type = 'debit';

    insert into public.wallet_transactions(
      user_id, type, amount_kobo, currency, status, reference, description
    )
    values (
      v_user_id, 'refund', v_amount, 'NGN', 'completed',
      'otp-refund:' || p_order_id::text,
      'Refund for unfulfilled USA SMS order ' || p_order_id::text
    )
    on conflict (reference) do nothing;
  end if;

  return v_updated > 0;
end;
$$;

revoke all on function public.reserve_temp_number_order(uuid,text,text,bigint,bigint,text,jsonb) from public, anon, authenticated;
revoke all on function public.complete_temp_number_order(uuid,text,text,text,timestamptz,text,text) from public, anon, authenticated;
revoke all on function public.mark_temp_number_order_pending(uuid,text) from public, anon, authenticated;
revoke all on function public.fail_temp_number_order(uuid) from public, anon, authenticated;
revoke all on function public.sync_temp_number_order_status(uuid,text,text,timestamptz,boolean) from public, anon, authenticated;

grant execute on function public.reserve_temp_number_order(uuid,text,text,bigint,bigint,text,jsonb) to service_role;
grant execute on function public.complete_temp_number_order(uuid,text,text,text,timestamptz,text,text) to service_role;
grant execute on function public.mark_temp_number_order_pending(uuid,text) to service_role;
grant execute on function public.fail_temp_number_order(uuid) to service_role;
grant execute on function public.sync_temp_number_order_status(uuid,text,text,timestamptz,boolean) to service_role;
