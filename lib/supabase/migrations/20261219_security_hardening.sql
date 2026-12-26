-- 1. Revoke unused anonymous privileges on admin-only import ledger
REVOKE ALL ON TABLE public.hansard_imports FROM anon;

-- 2. Hide unpublished MCAs from public and non-admin authenticated queries
DROP POLICY IF EXISTS public_read ON public.mcas;
CREATE POLICY public_read ON public.mcas
  FOR SELECT TO anon
  USING (status <> 'Unpublished');

DROP POLICY IF EXISTS authenticated_read ON public.mcas;
CREATE POLICY authenticated_read ON public.mcas
  FOR SELECT TO authenticated
  USING (status <> 'Unpublished' OR (SELECT private.cg_is_admin()));

-- 3. Defense-in-depth trigger preventing non-admin escalation of profiles.is_admin
--    (Even if a future migration accidentally grants table-level UPDATE on profiles)
CREATE OR REPLACE FUNCTION private.guard_profile_is_admin()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NEW.is_admin IS DISTINCT FROM OLD.is_admin THEN
    IF auth.uid() IS NOT NULL AND NOT private.cg_is_admin() THEN
      RAISE EXCEPTION 'Only administrators or service role can change is_admin';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION private.guard_profile_is_admin() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_guard_profile_is_admin ON public.profiles;
CREATE TRIGGER trg_guard_profile_is_admin
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION private.guard_profile_is_admin();

-- 4. Restrict political-party-symbols bucket size and MIME types (no SVG)
UPDATE storage.buckets
SET
  file_size_limit = 5242880,
  allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif']
WHERE id = 'political-party-symbols';
