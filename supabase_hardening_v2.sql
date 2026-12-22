-- =========================================================================
-- GOLDEN MINDS AFRICA - CONSOLIDATED SECURITY HARDENING MIGRATION (v2)
-- Run this single idempotent script in Supabase SQL Editor.
-- Execution order note: This script supersedes role/helper definitions in
-- supabase_migration.sql and supabase_roles_migration.sql.
-- =========================================================================

-- 1. CANONICAL ROLE CHECK & HELPER FUNCTIONS (M9)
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

CREATE OR REPLACE FUNCTION "public"."is_admin"()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid()
      AND role IN ('admin', 'secretary_general')
  );
$$;

REVOKE ALL ON FUNCTION "public"."is_admin"() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION "public"."is_admin"() TO anon, authenticated;

CREATE OR REPLACE FUNCTION "public"."is_admin_staff"()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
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

-- 2. ENSURE NEW SIGNUPS ALWAYS GET A PROFILE ROW (M10)
CREATE OR REPLACE FUNCTION "public"."handle_new_user"()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, avatar_url, role)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name', ''),
    COALESCE(NEW.raw_user_meta_data->>'avatar_url', NEW.raw_user_meta_data->>'picture', ''),
    'fellow'
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 3. LOCK DOWN ATTENDANCE INSERTS TO SERVER SERVICE ROLE ONLY (H2)
DROP POLICY IF EXISTS "Users can insert own attendance" ON "public"."attendance";
DROP POLICY IF EXISTS "Users can check in" ON "public"."attendance";
REVOKE INSERT, UPDATE, DELETE ON TABLE "public"."attendance" FROM anon, authenticated;

-- 4. SERVER-SIDE PARTICIPATION SCORE & STREAK RECALCULATION (H3)
CREATE OR REPLACE FUNCTION "public"."recalculate_fellow_metrics"(target_user_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_attendance_pts INTEGER := 0;
  v_posts_pts INTEGER := 0;
  v_likes_pts INTEGER := 0;
  v_streak INTEGER := 0;
BEGIN
  IF target_user_id IS NULL THEN
    RETURN;
  END IF;

  SELECT COUNT(*) * 10
    INTO v_attendance_pts
    FROM public.attendance
   WHERE user_id = target_user_id
     AND status IN ('present', 'late');

  SELECT COUNT(*) * 5
    INTO v_posts_pts
    FROM public.posts
   WHERE author_id = target_user_id;

  SELECT COUNT(*) * 2
    INTO v_likes_pts
    FROM public.likes l
    JOIN public.posts p ON p.id = l.post_id
   WHERE p.author_id = target_user_id;

  -- Consecutive days streak based on attendance dates (most recent first)
  WITH distinct_days AS (
    SELECT DISTINCT (created_at AT TIME ZONE 'UTC')::DATE AS d
      FROM public.attendance
     WHERE user_id = target_user_id
       AND status IN ('present', 'late')
     ORDER BY d DESC
  ),
  numbered AS (
    SELECT d, ROW_NUMBER() OVER (ORDER BY d DESC) AS rn
      FROM distinct_days
  )
  SELECT COUNT(*)
    INTO v_streak
    FROM numbered
   WHERE d = (SELECT MAX(d) FROM distinct_days) - (rn - 1)::INTEGER
     AND (SELECT MAX(d) FROM distinct_days) >= CURRENT_DATE - 1;

  UPDATE public.profiles
     SET participation_score = GREATEST(0, v_attendance_pts + v_posts_pts + v_likes_pts),
         attendance_streak = GREATEST(0, COALESCE(v_streak, 0))
   WHERE id = target_user_id;
END;
$$;

CREATE OR REPLACE FUNCTION "public"."trg_recalc_attendance_metrics"()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    PERFORM public.recalculate_fellow_metrics(OLD.user_id);
    RETURN OLD;
  END IF;
  PERFORM public.recalculate_fellow_metrics(NEW.user_id);
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_attendance_metrics ON "public"."attendance";
CREATE TRIGGER trg_attendance_metrics
  AFTER INSERT OR UPDATE OR DELETE ON "public"."attendance"
  FOR EACH ROW EXECUTE FUNCTION public.trg_recalc_attendance_metrics();

CREATE OR REPLACE FUNCTION "public"."trg_recalc_post_metrics"()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    PERFORM public.recalculate_fellow_metrics(OLD.author_id);
    RETURN OLD;
  END IF;
  PERFORM public.recalculate_fellow_metrics(NEW.author_id);
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_posts_metrics ON "public"."posts";
CREATE TRIGGER trg_posts_metrics
  AFTER INSERT OR UPDATE OR DELETE ON "public"."posts"
  FOR EACH ROW EXECUTE FUNCTION public.trg_recalc_post_metrics();

CREATE OR REPLACE FUNCTION "public"."trg_recalc_like_metrics"()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_author_id UUID;
BEGIN
  SELECT author_id INTO v_author_id
    FROM public.posts
   WHERE id = COALESCE(NEW.post_id, OLD.post_id);
  IF v_author_id IS NOT NULL THEN
    PERFORM public.recalculate_fellow_metrics(v_author_id);
  END IF;
  RETURN COALESCE(NEW, OLD);
END;
$$;

DROP TRIGGER IF EXISTS trg_likes_metrics ON "public"."likes";
CREATE TRIGGER trg_likes_metrics
  AFTER INSERT OR DELETE ON "public"."likes"
  FOR EACH ROW EXECUTE FUNCTION public.trg_recalc_like_metrics();

-- 5. RESTRICT SCOPED ADMIN_STATE READS & WRITES TO KEY WHITELIST (H5)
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

-- 6. LOCK DOWN AUDIT_LOGS INSERTS TO SERVER SERVICE ROLE ONLY (H6)
DROP POLICY IF EXISTS "Moderators can insert audit logs" ON "public"."audit_logs";
DROP POLICY IF EXISTS "Users can insert moderation audit logs" ON "public"."audit_logs";
DROP POLICY IF EXISTS "Allow moderation log insert" ON "public"."audit_logs";
REVOKE INSERT, UPDATE, DELETE ON TABLE "public"."audit_logs" FROM anon, authenticated;

-- 7. PREVENT SELF-DECLARED QUIZ SCORES IN LEARNING_PROGRESS (H1)
DROP POLICY IF EXISTS "Users can insert own learning_progress" ON "public"."learning_progress";
DROP POLICY IF EXISTS "Users can update own learning_progress" ON "public"."learning_progress";
DROP POLICY IF EXISTS "Users can upsert own learning_progress" ON "public"."learning_progress";
DROP POLICY IF EXISTS "Users manage own learning_progress" ON "public"."learning_progress";

CREATE POLICY "Users can insert read-only learning_progress"
ON "public"."learning_progress"
FOR INSERT
WITH CHECK (
  auth.uid() = user_id
  AND COALESCE(quiz_score, 0) = 0
  AND COALESCE(quiz_attempted, false) = false
);

CREATE POLICY "Users can update read flag on learning_progress"
ON "public"."learning_progress"
FOR UPDATE
USING (auth.uid() = user_id)
WITH CHECK (
  auth.uid() = user_id
  AND quiz_score IS NOT DISTINCT FROM (
    SELECT lp.quiz_score FROM public.learning_progress lp
     WHERE lp.user_id = learning_progress.user_id
       AND lp.session_id = learning_progress.session_id
  )
  AND quiz_attempted IS NOT DISTINCT FROM (
    SELECT lp.quiz_attempted FROM public.learning_progress lp
     WHERE lp.user_id = learning_progress.user_id
       AND lp.session_id = learning_progress.session_id
  )
);

-- 8. NEWSLETTER CONSENT & SERVER-ONLY INSERTS (M1)
ALTER TABLE "public"."subscribers"
  ADD COLUMN IF NOT EXISTS "consent_at" TIMESTAMPTZ DEFAULT NOW();

DROP POLICY IF EXISTS "Anyone can subscribe" ON "public"."subscribers";
DROP POLICY IF EXISTS "Allow anonymous insert" ON "public"."subscribers";
REVOKE INSERT ON TABLE "public"."subscribers" FROM anon, authenticated;

-- 9. AVATARS STORAGE BUCKET POLICIES (M3)
INSERT INTO storage.buckets (id, name, public)
VALUES ('avatars', 'avatars', true)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Public read avatars" ON storage.objects;
CREATE POLICY "Public read avatars"
ON storage.objects
FOR SELECT
USING (bucket_id = 'avatars');

DROP POLICY IF EXISTS "Users upload own avatar" ON storage.objects;
CREATE POLICY "Users upload own avatar"
ON storage.objects
FOR INSERT
WITH CHECK (
  bucket_id = 'avatars'
  AND auth.role() = 'authenticated'
  AND (storage.foldername(name))[1] = auth.uid()::TEXT
);

DROP POLICY IF EXISTS "Users update own avatar" ON storage.objects;
CREATE POLICY "Users update own avatar"
ON storage.objects
FOR UPDATE
USING (
  bucket_id = 'avatars'
  AND auth.role() = 'authenticated'
  AND (storage.foldername(name))[1] = auth.uid()::TEXT
)
WITH CHECK (
  bucket_id = 'avatars'
  AND auth.role() = 'authenticated'
  AND (storage.foldername(name))[1] = auth.uid()::TEXT
);

DROP POLICY IF EXISTS "Users delete own avatar" ON storage.objects;
CREATE POLICY "Users delete own avatar"
ON storage.objects
FOR DELETE
USING (
  bucket_id = 'avatars'
  AND auth.role() = 'authenticated'
  AND (storage.foldername(name))[1] = auth.uid()::TEXT
);

-- 10. CONSTRAIN POSTS.TYPE TO KNOWN VALUES (L5)
UPDATE "public"."posts"
   SET "type" = 'article'
 WHERE "type" IS NULL
    OR "type" NOT IN ('post', 'article', 'brief', 'debate', 'project', 'announcement');

ALTER TABLE "public"."posts"
  DROP CONSTRAINT IF EXISTS "posts_type_check";

ALTER TABLE "public"."posts"
  ADD CONSTRAINT "posts_type_check"
  CHECK ("type" IN ('post', 'article', 'brief', 'debate', 'project', 'announcement'));

-- 11. ENSURE CERTIFICATIONS VERIFICATION COLUMNS EXIST (C3 / C4)
ALTER TABLE "public"."certifications"
  ADD COLUMN IF NOT EXISTS "certificate_code" TEXT,
  ADD COLUMN IF NOT EXISTS "awarded_at" TIMESTAMPTZ;

CREATE UNIQUE INDEX IF NOT EXISTS idx_certifications_code
  ON "public"."certifications"("certificate_code")
  WHERE "certificate_code" IS NOT NULL;
