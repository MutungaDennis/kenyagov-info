-- Hide inactive leaders whose status is still 'Active' from public/non-admin reads,
-- while preserving historical 'Former' leader profiles.
DROP POLICY IF EXISTS public_read ON public.leaders;
CREATE POLICY public_read ON public.leaders FOR SELECT TO anon
  USING (is_active IS TRUE OR status <> 'Active'::leader_status);

DROP POLICY IF EXISTS authenticated_read ON public.leaders;
CREATE POLICY authenticated_read ON public.leaders FOR SELECT TO authenticated
  USING (is_active IS TRUE OR status <> 'Active'::leader_status OR (SELECT private.cg_is_admin()));
