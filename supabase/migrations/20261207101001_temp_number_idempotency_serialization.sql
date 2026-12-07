-- Serialize per-customer wallet reservations before checking idempotency.
-- This prevents two concurrent requests with the same key from racing past
-- the first lookup and attempting to create a second debit/order.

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

  -- A per-customer row lock serializes balance reservations and idempotency checks.
  perform 1 from public.profiles where id = p_user_id for update;
  if not found then raise exception 'customer_profile_not_found'; end if;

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
      'id', v_order.id, 'status', v_order.status,
      'provider_order_id', v_order.provider_order_id,
      'provider_request_body', v_order.provider_request_body,
      'service_name', (select s.name from public.services s where s.id = v_order.service_id),
      'phone_number', v_order.phone_number, 'amount_kobo', v_order.amount_kobo
    );
  end if;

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

  if v_balance < p_customer_amount_kobo then raise exception 'insufficient_wallet_balance'; end if;

  insert into public.services(provider_code, provider_service_id, name, country_code, price_kobo, is_active)
  values ('temp-number', p_service_code, p_service_name, 'US', p_customer_amount_kobo, true)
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
    'otp-order:' || v_order.id::text, 'Reserved for USA SMS order ' || v_order.id::text
  );

  return jsonb_build_object(
    'id', v_order.id, 'status', v_order.status,
    'provider_order_id', v_order.provider_order_id,
    'provider_request_body', v_order.provider_request_body,
    'service_name', p_service_name, 'phone_number', v_order.phone_number,
    'amount_kobo', v_order.amount_kobo
  );
end;
$$;

revoke all on function public.reserve_temp_number_order(uuid,text,text,bigint,bigint,text,jsonb) from public, anon, authenticated;
grant execute on function public.reserve_temp_number_order(uuid,text,text,bigint,bigint,text,jsonb) to service_role;
