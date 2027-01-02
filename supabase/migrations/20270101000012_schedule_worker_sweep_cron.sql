-- Schedule idempotent background worker sweep (outbox delivery + 15-minute reservation cleanup)
-- Runs every 5 minutes inside Postgres via pg_cron without requiring an external paid scheduler.
CREATE EXTENSION IF NOT EXISTS pg_cron WITH SCHEMA pg_catalog;

DO $$
DECLARE
  v_job_id bigint;
BEGIN
  SELECT jobid INTO v_job_id
  FROM cron.job
  WHERE jobname = 'loom_scheduled_worker_sweep'
  LIMIT 1;

  IF v_job_id IS NOT NULL THEN
    PERFORM cron.unschedule(v_job_id);
  END IF;

  PERFORM cron.schedule(
    'loom_scheduled_worker_sweep',
    '*/5 * * * *',
    $cmd$SELECT public.scheduled_worker_sweep_tx();$cmd$
  );
END;
$$;
