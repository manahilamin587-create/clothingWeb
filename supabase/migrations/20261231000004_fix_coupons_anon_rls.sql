-- Fix anon SELECT policy on public.coupons so anon never evaluates private.is_staff()

drop policy if exists coupons_read_public on public.coupons;

create policy coupons_read_anon on public.coupons
  for select to anon
  using (enabled = true);

create policy coupons_read_authenticated on public.coupons
  for select to authenticated
  using (enabled = true or (select private.is_staff()));
