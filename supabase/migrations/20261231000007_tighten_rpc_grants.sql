-- Tighten EXECUTE grants on authenticated/staff-only SECURITY DEFINER RPCs (explicitly revoke anon)

revoke execute on function public.cancel_order_tx(uuid, text) from anon, public;
revoke execute on function public.request_return_tx(uuid, text, jsonb) from anon, public;
revoke execute on function public.staff_transition_order_tx(uuid, text, text, text) from anon, public;
revoke execute on function public.staff_confirm_cod_payment_tx(uuid) from anon, public;
revoke execute on function public.staff_process_return_tx(uuid, text, jsonb, text, integer) from anon, public;
revoke execute on function public.release_expired_holds_tx() from anon, public;
