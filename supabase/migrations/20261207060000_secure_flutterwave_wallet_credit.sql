create or replace function public.complete_flutterwave_payment(
  p_reference text,
  p_transaction_id text,
  p_amount_kobo bigint,
  p_currency text,
  p_customer_email text
) returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid;
  v_expected_amount bigint;
  v_expected_email text;
  v_status text;
begin
  if coalesce(current_setting('request.jwt.claim.role', true), '') <> 'service_role' then
    raise exception 'forbidden';
  end if;

  select wt.user_id, wt.amount_kobo, u.email, wt.status
    into v_user_id, v_expected_amount, v_expected_email, v_status
  from public.wallet_transactions wt
  join auth.users u on u.id = wt.user_id
  where wt.reference = p_reference and wt.type = 'credit'
  for update of wt;

  if not found then return false; end if;
  if v_status = 'completed' then return true; end if;
  if v_status <> 'pending' then return false; end if;
  if p_currency <> 'NGN' or p_amount_kobo <> v_expected_amount then return false; end if;
  if lower(coalesce(v_expected_email, '')) <> lower(coalesce(p_customer_email, '')) then return false; end if;
  if p_transaction_id = '' or p_reference = '' then return false; end if;

  insert into public.payment_events(provider, event_id, reference, event_type, verified, processed_at)
  values ('flutterwave', 'flutterwave:' || p_transaction_id, p_reference, 'charge.completed', true, now())
  on conflict (event_id) do nothing;

  if not found then
    if exists (
      select 1 from public.payment_events
      where event_id = 'flutterwave:' || p_transaction_id
        and provider = 'flutterwave' and reference = p_reference and verified = true
    ) then
      update public.wallet_transactions
      set status = 'completed'
      where reference = p_reference and status = 'pending';
      return true;
    end if;
    return false;
  end if;

  update public.wallet_transactions
  set status = 'completed'
  where reference = p_reference and status = 'pending';

  return found;
end;
$$;

revoke all on function public.complete_flutterwave_payment(text,text,bigint,text,text) from public, anon, authenticated;
grant execute on function public.complete_flutterwave_payment(text,text,bigint,text,text) to service_role;
