-- =========================================================================
-- GOLDEN MINDS AFRICA - ADMIN STAFF ROLES MIGRATION (Idempotent)
-- Run this once in Supabase SQL Editor to enable the new executive roles:
--   - secretary_general       (Full Access)
--   - regional_director       (Community & Engagement)
--   - national_director       (Community & Engagement)
--   - program_director        (Learning Hub, Calendar, Training & Awards)
--   - information_propaganda  (Media, Information & Management Tools)
-- =========================================================================

ALTER TABLE "public"."profiles"
  DROP CONSTRAINT IF EXISTS "profiles_role_check";

ALTER TABLE "public"."profiles"
  ADD CONSTRAINT "profiles_role_check"
  CHECK (
    "role" IN (
      'fellow',
      'admin',
      'secretary_general',
      'regional_director',
      'national_director',
      'program_director',
      'information_propaganda',
      'moderator',
      'student',
      'mentor'
    )
  );

-- Full-access check (Administrator & Secretary General)
CREATE OR REPLACE FUNCTION "public"."is_admin"()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = auth.uid()
      AND role IN ('admin', 'secretary_general')
  );
$$;

REVOKE ALL ON FUNCTION "public"."is_admin"() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION "public"."is_admin"() TO anon, authenticated;

-- Admin staff console check (all 5 executive roles + admin)
CREATE OR REPLACE FUNCTION "public"."is_admin_staff"()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = auth.uid()
      AND role IN (
        'admin',
        'secretary_general',
        'regional_director',
        'national_director',
        'program_director',
        'information_propaganda'
      )
  );
$$;

REVOKE ALL ON FUNCTION "public"."is_admin_staff"() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION "public"."is_admin_staff"() TO anon, authenticated;

-- Allow admin staff to read admin_state only for their scoped modules
DROP POLICY IF EXISTS "Admins can read admin_state" ON "public"."admin_state";
CREATE POLICY "Admins can read admin_state"
ON "public"."admin_state"
FOR SELECT
USING (
  public.is_admin()
  OR (
    public.is_admin_staff()
    AND key IN ('publications', 'mentors', 'fellow_contents', 'virtual_rooms', 'membership_data', 'growth_data', 'debates')
  )
);

-- Allow Information & Propaganda, Regional/National Directors, and full admins
-- to manage publications & site content via admin_state while restricting sensitive keys.
DROP POLICY IF EXISTS "Admins can manage admin_state" ON "public"."admin_state";
CREATE POLICY "Admins can manage admin_state"
ON "public"."admin_state"
FOR ALL
USING (
  public.is_admin()
  OR (
    public.is_admin_staff()
    AND key IN ('publications', 'mentors', 'fellow_contents', 'virtual_rooms', 'membership_data', 'growth_data', 'debates')
  )
)
WITH CHECK (
  public.is_admin()
  OR (
    public.is_admin_staff()
    AND key IN ('publications', 'mentors', 'fellow_contents', 'virtual_rooms', 'membership_data', 'growth_data', 'debates')
  )
);
