-- Phase 5 (Task 5.3): Restrict payment mutation, outbox processing, and hold release
-- strictly to service_role (trusted backend/worker), plus staff-gated sweep wrapper and worker_runs log.

-- Operational telemetry for scheduled & manual background sweeps (Tasks 5.3 & 5.4)
create table if not exists public.worker_runs (
  id uuid primary key default gen_random_uuid(),
  run_type text not null check (run_type in ('scheduled_sweep', 'staff_manual_sweep', 'post_order_kick')),
  actor_id uuid references auth.users(id) on delete set null,
  status text not null check (status in ('ok', 'error')),
  outbox_sent integer not null default 0,
  outbox_failed integer not null default 0,
  holds_released integer not null default 0,
  error_message text not null default '',
  started_at timestamptz not null default now(),
  finished_at timestamptz not null default now()
);

create index if not exists worker_runs_started_at_idx on public.worker_runs (started_at desc);
create index if not exists worker_runs_actor_id_idx on public.worker_runs (actor_id);

alter table public.worker_runs enable row level security;

create policy worker_runs_staff_select on public.worker_runs
  for select to authenticated
  using ((select private.is_staff()));

-- Revoke PUBLIC, anon, and ordinary authenticated execute rights on payment & worker RPCs
revoke all on function public.process_payment_event_tx(text, text, text, text, integer, text, jsonb) from public, anon, authenticated;
grant execute on function public.process_payment_event_tx(text, text, text, text, integer, text, jsonb) to service_role;

revoke all on function public.process_outbox_batch_tx(integer, boolean) from public, anon, authenticated;
grant execute on function public.process_outbox_batch_tx(integer, boolean) to service_role;

revoke all on function public.release_expired_holds_tx() from public, anon, authenticated;
grant execute on function public.release_expired_holds_tx() to service_role;

-- Tighten internal trigger helper functions so anon/authenticated cannot invoke them directly
revoke all on function private.handle_new_user() from public, anon, authenticated;
revoke all on function private.set_updated_at() from public, anon, authenticated;

-- Staff-gated manual sweep wrapper (for /admin/orders button):
-- Explicitly verifies private.is_staff() and never exposes p_simulate_failure.
create or replace function public.staff_run_worker_sweep_tx()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_started timestamptz := now();
  v_outbox jsonb;
  v_holds jsonb;
begin
  if v_uid is null or not private.is_staff() then
    raise exception 'FORBIDDEN: Staff permission required';
  end if;

  v_outbox := public.process_outbox_batch_tx(50, false);
  v_holds := public.release_expired_holds_tx();

  insert into public.worker_runs (
    run_type, actor_id, status, outbox_sent, outbox_failed, holds_released, started_at, finished_at
  ) values (
    'staff_manual_sweep',
    v_uid,
    'ok',
    coalesce((v_outbox ->> 'sent')::integer, 0),
    coalesce((v_outbox ->> 'failed')::integer, 0),
    coalesce((v_holds ->> 'releasedCount')::integer, 0),
    v_started,
    now()
  );

  return jsonb_build_object(
    'outbox', v_outbox,
    'releasedExpiredHolds', v_holds
  );
end;
$$;

revoke all on function public.staff_run_worker_sweep_tx() from public, anon;
grant execute on function public.staff_run_worker_sweep_tx() to authenticated, service_role;
