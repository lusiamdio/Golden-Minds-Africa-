-- =========================================================================
-- GOLDEN MINDS AFRICA - HARDENED DATABASE SCHEMA (Fresh Install)
-- Target Platform: Supabase (PostgreSQL 15+)
-- NOTE: To upgrade an EXISTING live database without losing data,
--       run supabase_migration.sql instead of this file.
-- =========================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ==========================================
-- 1. MASTER TABLES
-- ==========================================

-- A. PROFILES (Linked strictly to Supabase Auth auth.users)
CREATE TABLE IF NOT EXISTS "public"."profiles" (
    "id" UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    "full_name" TEXT NOT NULL DEFAULT '',
    "avatar_url" TEXT DEFAULT '',
    "role" TEXT NOT NULL DEFAULT 'fellow' CHECK ("role" IN ('fellow', 'admin', 'secretary_general', 'regional_director', 'national_director', 'program_director', 'information_propaganda', 'moderator', 'student', 'mentor')),
    "bio" TEXT,
    "skills" TEXT[] DEFAULT '{}'::TEXT[],
    "participation_score" INTEGER NOT NULL DEFAULT 0 CHECK ("participation_score" >= 0),
    "attendance_streak" INTEGER NOT NULL DEFAULT 0 CHECK ("attendance_streak" >= 0),
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_profiles_role ON "public"."profiles"("role");
CREATE INDEX IF NOT EXISTS idx_profiles_participation_score ON "public"."profiles"("participation_score" DESC);

-- B. DEBATES (Academic programs and sessions)
CREATE TABLE IF NOT EXISTS "public"."debates" (
    "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "topic" TEXT NOT NULL,
    "description" TEXT DEFAULT '',
    "scheduled_for" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    "status" TEXT NOT NULL DEFAULT 'upcoming' CHECK ("status" IN ('upcoming', 'live', 'completed')),
    "created_by" UUID REFERENCES "public"."profiles"("id") ON DELETE SET NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_debates_scheduled ON "public"."debates"("scheduled_for" DESC);

-- C. SESSIONS (Venue coordinates for server-side attendance verification)
CREATE TABLE IF NOT EXISTS "public"."sessions" (
    "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "title" TEXT NOT NULL,
    "venue_name" TEXT NOT NULL DEFAULT '',
    "venue_lat" DOUBLE PRECISION,
    "venue_lng" DOUBLE PRECISION,
    "radius_meters" INTEGER NOT NULL DEFAULT 250 CHECK ("radius_meters" > 0 AND "radius_meters" <= 10000),
    "starts_at" TIMESTAMPTZ NOT NULL,
    "ends_at" TIMESTAMPTZ NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT TRUE,
    "created_by" UUID REFERENCES "public"."profiles"("id") ON DELETE SET NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT valid_session_window CHECK ("ends_at" > "starts_at")
);

CREATE INDEX IF NOT EXISTS idx_sessions_window ON "public"."sessions"("starts_at" DESC, "is_active");

-- D. ATTENDANCE (One row per session per fellow; verified server-side)
CREATE TABLE IF NOT EXISTS "public"."attendance" (
    "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "session_id" UUID NOT NULL REFERENCES "public"."sessions"("id") ON DELETE CASCADE,
    "user_id" UUID NOT NULL REFERENCES "public"."profiles"("id") ON DELETE CASCADE,
    "status" TEXT NOT NULL DEFAULT 'present' CHECK ("status" IN ('present', 'absent', 'excused', 'late')),
    "geo_verified" BOOLEAN NOT NULL DEFAULT FALSE,
    "latitude" DOUBLE PRECISION,
    "longitude" DOUBLE PRECISION,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT unique_session_user_attendance UNIQUE ("session_id", "user_id")
);

CREATE INDEX IF NOT EXISTS idx_attendance_user ON "public"."attendance"("user_id");
CREATE INDEX IF NOT EXISTS idx_attendance_session ON "public"."attendance"("session_id");
CREATE INDEX IF NOT EXISTS idx_attendance_created_at ON "public"."attendance"("created_at" DESC);

-- E. FORUM POSTS (Public community content ONLY - never store admin state or PII)
CREATE TABLE IF NOT EXISTS "public"."posts" (
    "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "author_id" UUID NOT NULL REFERENCES "public"."profiles"("id") ON DELETE CASCADE,
    "title" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "tags" TEXT[] DEFAULT '{}'::TEXT[],
    "type" TEXT NOT NULL DEFAULT 'post' CHECK ("type" <> 'admin_state'),
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_posts_author ON "public"."posts"("author_id");
CREATE INDEX IF NOT EXISTS idx_posts_created_at ON "public"."posts"("created_at" DESC);

-- F. FORUM LIKES (One upvote per user per post)
CREATE TABLE IF NOT EXISTS "public"."likes" (
    "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "post_id" UUID NOT NULL REFERENCES "public"."posts"("id") ON DELETE CASCADE,
    "user_id" UUID NOT NULL REFERENCES "public"."profiles"("id") ON DELETE CASCADE,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT unique_post_user_like UNIQUE("post_id", "user_id")
);

CREATE INDEX IF NOT EXISTS idx_likes_post ON "public"."likes"("post_id");

-- G. AI NOTES (Private per-user study materials)
CREATE TABLE IF NOT EXISTS "public"."ai_notes" (
    "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL REFERENCES "public"."profiles"("id") ON DELETE CASCADE,
    "session_id" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "tags" TEXT[] DEFAULT '{}'::TEXT[],
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ai_notes_user ON "public"."ai_notes"("user_id");
CREATE INDEX IF NOT EXISTS idx_ai_notes_created_at ON "public"."ai_notes"("created_at" DESC);

-- H. ADMIN STATE (Dedicated table with admin-only access; replaces public.posts admin_state blobs)
CREATE TABLE IF NOT EXISTS "public"."admin_state" (
    "key" TEXT PRIMARY KEY,
    "value" JSONB NOT NULL DEFAULT '{}'::JSONB,
    "updated_by" UUID REFERENCES "public"."profiles"("id") ON DELETE SET NULL,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- I. SUBSCRIBERS (Insert-only newsletter table; no public read)
CREATE TABLE IF NOT EXISTS "public"."subscribers" (
    "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "email" TEXT NOT NULL UNIQUE,
    "subscribed_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT valid_subscriber_email CHECK ("email" ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$')
);

-- J. PAYMENTS (Stripe Checkout records; written strictly server-side via service role)
CREATE TABLE IF NOT EXISTS "public"."payments" (
    "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL REFERENCES "public"."profiles"("id") ON DELETE CASCADE,
    "stripe_session_id" TEXT NOT NULL UNIQUE,
    "stripe_payment_intent_id" TEXT,
    "payment_type" TEXT NOT NULL CHECK ("payment_type" IN ('membership', 'donation')),
    "months" INTEGER CHECK ("months" IS NULL OR "months" IN (1, 3, 6)),
    "amount_cents" INTEGER NOT NULL CHECK ("amount_cents" > 0),
    "currency" TEXT NOT NULL DEFAULT 'zar' CHECK ("currency" = 'zar'),
    "reason" TEXT NOT NULL DEFAULT '',
    "note" TEXT DEFAULT '',
    "is_anonymous" BOOLEAN NOT NULL DEFAULT FALSE,
    "status" TEXT NOT NULL DEFAULT 'pending' CHECK ("status" IN ('pending', 'completed', 'failed', 'expired')),
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    "completed_at" TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_payments_user ON "public"."payments"("user_id");
CREATE INDEX IF NOT EXISTS idx_payments_created_at ON "public"."payments"("created_at" DESC);

-- ==========================================
-- 2. HELPER FUNCTIONS (SECURITY DEFINER)
-- ==========================================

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

-- Automatically create a fellow profile row when a new Auth user signs up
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
FOR EACH ROW EXECUTE FUNCTION "public"."handle_new_user"();

-- ==========================================
-- 3. REALTIME PUBLICATION
-- ==========================================

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    CREATE PUBLICATION supabase_realtime;
  END IF;
END $$;

ALTER PUBLICATION supabase_realtime ADD TABLE "public"."profiles";
ALTER PUBLICATION supabase_realtime ADD TABLE "public"."debates";
ALTER PUBLICATION supabase_realtime ADD TABLE "public"."sessions";
ALTER PUBLICATION supabase_realtime ADD TABLE "public"."attendance";
ALTER PUBLICATION supabase_realtime ADD TABLE "public"."posts";
ALTER PUBLICATION supabase_realtime ADD TABLE "public"."likes";
ALTER PUBLICATION supabase_realtime ADD TABLE "public"."ai_notes";
ALTER PUBLICATION supabase_realtime ADD TABLE "public"."admin_state";
ALTER PUBLICATION supabase_realtime ADD TABLE "public"."payments";

-- ==========================================
-- 4. STORAGE BUCKET (Avatars)
-- ==========================================
INSERT INTO storage.buckets (id, name, public)
VALUES ('avatars', 'avatars', true)
ON CONFLICT (id) DO NOTHING;

-- ==========================================
-- 5. STRICT ROW-LEVEL SECURITY (RLS) POLICIES
-- ==========================================

ALTER TABLE "public"."profiles" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."debates" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."sessions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."attendance" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."posts" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."likes" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."ai_notes" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."admin_state" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."subscribers" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."payments" ENABLE ROW LEVEL SECURITY;

-- PROFILES: Authenticated users can view basic profiles (or own/admin);
-- users may only insert/update their own non-privileged fields.
CREATE POLICY "Authenticated users can view profiles"
ON "public"."profiles" FOR SELECT
TO authenticated
USING (true);

CREATE POLICY "Users can insert own non-admin profile"
ON "public"."profiles" FOR INSERT
TO authenticated
WITH CHECK (
  auth.uid() = id
  AND role = 'fellow'
  AND participation_score = 0
  AND attendance_streak = 0
);

CREATE POLICY "Users can update own profile without privilege escalation"
ON "public"."profiles" FOR UPDATE
TO authenticated
USING (auth.uid() = id OR public.is_admin())
WITH CHECK (
  public.is_admin()
  OR (
    auth.uid() = id
    AND role = (SELECT p.role FROM public.profiles p WHERE p.id = auth.uid())
    AND participation_score = (SELECT p.participation_score FROM public.profiles p WHERE p.id = auth.uid())
    AND attendance_streak = (SELECT p.attendance_streak FROM public.profiles p WHERE p.id = auth.uid())
  )
);

CREATE POLICY "Admins can delete profiles"
ON "public"."profiles" FOR DELETE
TO authenticated
USING (public.is_admin());

-- DEBATES: Viewable by signed-in users (and public schedule if desired); admin writes only
CREATE POLICY "Debates are readable"
ON "public"."debates" FOR SELECT
TO anon, authenticated
USING (true);

CREATE POLICY "Admins can manage debates"
ON "public"."debates" FOR ALL
TO authenticated
USING (public.is_admin())
WITH CHECK (public.is_admin());

-- SESSIONS: Authenticated users can read active session metadata; admins manage all
CREATE POLICY "Authenticated users can view active sessions"
ON "public"."sessions" FOR SELECT
TO authenticated
USING (is_active = true OR public.is_admin());

CREATE POLICY "Admins can manage sessions"
ON "public"."sessions" FOR ALL
TO authenticated
USING (public.is_admin())
WITH CHECK (public.is_admin());

-- ATTENDANCE: Strictly own-row SELECT; admins can view all.
-- Direct browser INSERT is disallowed for geo_verified=true; server API verifies location
-- using service role or enforces geo_verified = false for unverified requests.
CREATE POLICY "Users can view own attendance or admin"
ON "public"."attendance" FOR SELECT
TO authenticated
USING (auth.uid() = user_id OR public.is_admin());

CREATE POLICY "Users can insert unverified own attendance only"
ON "public"."attendance" FOR INSERT
TO authenticated
WITH CHECK (
  auth.uid() = user_id
  AND geo_verified = false
);

CREATE POLICY "Admins can update or delete attendance"
ON "public"."attendance" FOR UPDATE
TO authenticated
USING (public.is_admin())
WITH CHECK (public.is_admin());

CREATE POLICY "Admins can delete attendance"
ON "public"."attendance" FOR DELETE
TO authenticated
USING (public.is_admin());

-- POSTS: Authenticated users can read non-admin-state posts; own-row writes + admin moderation
CREATE POLICY "Authenticated users can read forum posts"
ON "public"."posts" FOR SELECT
TO authenticated
USING (type <> 'admin_state');

CREATE POLICY "Users can create own forum posts"
ON "public"."posts" FOR INSERT
TO authenticated
WITH CHECK (
  auth.uid() = author_id
  AND type <> 'admin_state'
);

CREATE POLICY "Authors or admins can update posts"
ON "public"."posts" FOR UPDATE
TO authenticated
USING (auth.uid() = author_id OR public.is_admin())
WITH CHECK (
  (auth.uid() = author_id OR public.is_admin())
  AND type <> 'admin_state'
);

CREATE POLICY "Authors or admins can delete posts"
ON "public"."posts" FOR DELETE
TO authenticated
USING (auth.uid() = author_id OR public.is_admin());

-- LIKES: Authenticated users read; own-row insert/delete
CREATE POLICY "Authenticated users can view likes"
ON "public"."likes" FOR SELECT
TO authenticated
USING (true);

CREATE POLICY "Users can add own likes"
ON "public"."likes" FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can remove own likes"
ON "public"."likes" FOR DELETE
TO authenticated
USING (auth.uid() = user_id OR public.is_admin());

-- AI NOTES: Strictly private to the owning user (or admin audit)
CREATE POLICY "Users can view own notes"
ON "public"."ai_notes" FOR SELECT
TO authenticated
USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own notes"
ON "public"."ai_notes" FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own notes"
ON "public"."ai_notes" FOR UPDATE
TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own notes"
ON "public"."ai_notes" FOR DELETE
TO authenticated
USING (auth.uid() = user_id);

-- ADMIN STATE: Strictly admin-only read and write
CREATE POLICY "Only admins can access admin_state"
ON "public"."admin_state" FOR ALL
TO authenticated
USING (public.is_admin())
WITH CHECK (public.is_admin());

-- SUBSCRIBERS: Insert-only for anon and authenticated; only admins can read/manage
CREATE POLICY "Anyone can subscribe with valid email"
ON "public"."subscribers" FOR INSERT
TO anon, authenticated
WITH CHECK (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$');

CREATE POLICY "Only admins can view subscribers"
ON "public"."subscribers" FOR SELECT
TO authenticated
USING (public.is_admin());

CREATE POLICY "Only admins can delete subscribers"
ON "public"."subscribers" FOR DELETE
TO authenticated
USING (public.is_admin());

-- PAYMENTS: Own-row or admin read only; writes happen strictly server-side via service role
CREATE POLICY "Users can view own payments or admin"
ON "public"."payments" FOR SELECT
TO authenticated
USING (auth.uid() = user_id OR public.is_admin());

-- ==========================================
-- 6. FULL PLATFORM SYNC TABLES & POLICIES
-- ==========================================

CREATE TABLE IF NOT EXISTS "public"."learning_progress" (
    "user_id" UUID NOT NULL REFERENCES "public"."profiles"("id") ON DELETE CASCADE,
    "session_id" TEXT NOT NULL,
    "is_read" BOOLEAN NOT NULL DEFAULT FALSE,
    "quiz_score" INTEGER NOT NULL DEFAULT 0 CHECK ("quiz_score" >= 0 AND "quiz_score" <= 100),
    "quiz_attempted" BOOLEAN NOT NULL DEFAULT FALSE,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY ("user_id", "session_id")
);

CREATE TABLE IF NOT EXISTS "public"."user_bookmarks" (
    "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL REFERENCES "public"."profiles"("id") ON DELETE CASCADE,
    "session_id" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE ("user_id", "session_id")
);

CREATE TABLE IF NOT EXISTS "public"."user_notes" (
    "user_id" UUID NOT NULL REFERENCES "public"."profiles"("id") ON DELETE CASCADE,
    "session_id" TEXT NOT NULL,
    "content" TEXT NOT NULL DEFAULT '',
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY ("user_id", "session_id")
);

CREATE TABLE IF NOT EXISTS "public"."brief_checklists" (
    "user_id" UUID NOT NULL REFERENCES "public"."profiles"("id") ON DELETE CASCADE,
    "item_key" TEXT NOT NULL,
    "checked" BOOLEAN NOT NULL DEFAULT FALSE,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY ("user_id", "item_key")
);

CREATE TABLE IF NOT EXISTS "public"."study_sessions" (
    "user_id" UUID NOT NULL REFERENCES "public"."profiles"("id") ON DELETE CASCADE,
    "study_date" DATE NOT NULL,
    "minutes" INTEGER NOT NULL DEFAULT 0 CHECK ("minutes" >= 0 AND "minutes" <= 1440),
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY ("user_id", "study_date")
);

CREATE TABLE IF NOT EXISTS "public"."user_settings" (
    "user_id" UUID PRIMARY KEY REFERENCES "public"."profiles"("id") ON DELETE CASCADE,
    "preferences" JSONB NOT NULL DEFAULT '{}'::JSONB,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS "public"."custom_events" (
    "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL REFERENCES "public"."profiles"("id") ON DELETE CASCADE,
    "title" TEXT NOT NULL,
    "event_date" DATE NOT NULL,
    "start_time" TEXT NOT NULL,
    "end_time" TEXT NOT NULL,
    "location" TEXT NOT NULL DEFAULT 'Personal Study',
    "description" TEXT NOT NULL DEFAULT '',
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS "public"."incident_reports" (
    "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "reporter_id" UUID REFERENCES "public"."profiles"("id") ON DELETE SET NULL,
    "target_name" TEXT NOT NULL,
    "reporter_name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "channel" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'Pending' CHECK ("status" IN ('Pending', 'Reviewed', 'Action Taken')),
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS "public"."audit_logs" (
    "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "actor_id" UUID REFERENCES "public"."profiles"("id") ON DELETE SET NULL,
    "admin_name" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "target" TEXT NOT NULL,
    "category" TEXT NOT NULL CHECK ("category" IN ('Security', 'Mentors', 'Publications', 'Moderation', 'System')),
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS "public"."certifications" (
    "user_id" UUID PRIMARY KEY REFERENCES "public"."profiles"("id") ON DELETE CASCADE,
    "passed" BOOLEAN NOT NULL DEFAULT FALSE,
    "score" INTEGER CHECK ("score" IS NULL OR ("score" >= 0 AND "score" <= 100)),
    "certificate_code" TEXT UNIQUE,
    "capstone_brief" TEXT DEFAULT '',
    "awarded_at" TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_user_bookmarks_user ON "public"."user_bookmarks"("user_id");
CREATE INDEX IF NOT EXISTS idx_study_sessions_date ON "public"."study_sessions"("user_id", "study_date" DESC);
CREATE INDEX IF NOT EXISTS idx_custom_events_user_date ON "public"."custom_events"("user_id", "event_date");
CREATE INDEX IF NOT EXISTS idx_incident_reports_status ON "public"."incident_reports"("status", "created_at" DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON "public"."audit_logs"("created_at" DESC);

ALTER TABLE "public"."learning_progress" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."user_bookmarks" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."user_notes" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."brief_checklists" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."study_sessions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."user_settings" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."custom_events" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."incident_reports" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."audit_logs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."certifications" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage own learning progress"
ON "public"."learning_progress" FOR ALL TO authenticated
USING (auth.uid() = user_id OR public.is_admin())
WITH CHECK (auth.uid() = user_id OR public.is_admin());

CREATE POLICY "Users manage own bookmarks"
ON "public"."user_bookmarks" FOR ALL TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users manage own seminar notes"
ON "public"."user_notes" FOR ALL TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users manage own brief checklist"
ON "public"."brief_checklists" FOR ALL TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users manage own study sessions"
ON "public"."study_sessions" FOR ALL TO authenticated
USING (auth.uid() = user_id OR public.is_admin())
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users manage own settings"
ON "public"."user_settings" FOR ALL TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users manage own custom events"
ON "public"."custom_events" FOR ALL TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Authenticated users can file incident reports"
ON "public"."incident_reports" FOR INSERT TO authenticated
WITH CHECK (reporter_id IS NULL OR reporter_id = auth.uid());

CREATE POLICY "Admins can view and manage incident reports"
ON "public"."incident_reports" FOR SELECT TO authenticated
USING (public.is_admin() OR reporter_id = auth.uid());

CREATE POLICY "Admins can update incident reports"
ON "public"."incident_reports" FOR UPDATE TO authenticated
USING (public.is_admin())
WITH CHECK (public.is_admin());

CREATE POLICY "Admins can delete incident reports"
ON "public"."incident_reports" FOR DELETE TO authenticated
USING (public.is_admin());

CREATE POLICY "Admins can read audit logs"
ON "public"."audit_logs" FOR SELECT TO authenticated
USING (public.is_admin());

CREATE POLICY "Authenticated users can append audit logs"
ON "public"."audit_logs" FOR INSERT TO authenticated
WITH CHECK (public.is_admin() OR (actor_id = auth.uid() AND category = 'Moderation'));

CREATE POLICY "Admins can delete audit logs"
ON "public"."audit_logs" FOR DELETE TO authenticated
USING (public.is_admin());

CREATE POLICY "Users can view own certification or admin"
ON "public"."certifications" FOR SELECT TO authenticated
USING (auth.uid() = user_id OR public.is_admin());

CREATE POLICY "Users can submit own ungraded capstone or admin manage"
ON "public"."certifications" FOR INSERT TO authenticated
WITH CHECK (public.is_admin() OR (auth.uid() = user_id AND passed = false AND score IS NULL));

CREATE POLICY "Users can update own pending capstone or admin manage"
ON "public"."certifications" FOR UPDATE TO authenticated
USING (public.is_admin() OR (auth.uid() = user_id AND passed = false))
WITH CHECK (public.is_admin() OR (auth.uid() = user_id AND passed = false AND score IS NULL));

CREATE POLICY "Admins can delete certifications"
ON "public"."certifications" FOR DELETE TO authenticated
USING (public.is_admin());

ALTER PUBLICATION supabase_realtime ADD TABLE "public"."learning_progress";
ALTER PUBLICATION supabase_realtime ADD TABLE "public"."user_bookmarks";
ALTER PUBLICATION supabase_realtime ADD TABLE "public"."custom_events";
ALTER PUBLICATION supabase_realtime ADD TABLE "public"."incident_reports";
ALTER PUBLICATION supabase_realtime ADD TABLE "public"."audit_logs";
ALTER PUBLICATION supabase_realtime ADD TABLE "public"."certifications";
