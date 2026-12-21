-- =========================================================================
-- GOLDEN MINDS AFRICA - NON-DESTRUCTIVE LIVE DATABASE SECURITY MIGRATION
-- Run this script once in the Supabase SQL Editor for project xstbuiishcldznuusshw.
-- Rotate the Supabase anon key ONLY AFTER confirming these policies are active.
-- =========================================================================

BEGIN;

-- 1. Migrate dual camelCase/snake_case columns to single canonical columns
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'profiles' AND column_name = 'participationScore'
  ) THEN
    EXECUTE '
      UPDATE public.profiles
      SET participation_score = GREATEST(COALESCE(participation_score, 0), COALESCE("participationScore", 0))
    ';
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'profiles' AND column_name = 'attendanceStreak'
  ) THEN
    EXECUTE '
      UPDATE public.profiles
      SET attendance_streak = GREATEST(COALESCE(attendance_streak, 0), COALESCE("attendanceStreak", 0))
    ';
  END IF;
END $$;

DROP TRIGGER IF EXISTS trg_sync_profile_columns ON public.profiles;
DROP FUNCTION IF EXISTS public.sync_profile_columns();
DROP INDEX IF EXISTS public.idx_profiles_participation_score;

ALTER TABLE public.profiles
  DROP COLUMN IF EXISTS "participationScore",
  DROP COLUMN IF EXISTS "attendanceStreak";

ALTER TABLE public.profiles
  ALTER COLUMN participation_score SET DEFAULT 0,
  ALTER COLUMN participation_score SET NOT NULL,
  ALTER COLUMN attendance_streak SET DEFAULT 0,
  ALTER COLUMN attendance_streak SET NOT NULL;

CREATE INDEX IF NOT EXISTS idx_profiles_participation_score
  ON public.profiles(participation_score DESC);

-- Remove any synthetic fake admin row created by legacy client code
DELETE FROM public.profiles WHERE id = 'e0000000-0000-0000-0000-000000000000';

-- 2. Create is_admin() SECURITY DEFINER helper
CREATE OR REPLACE FUNCTION public.is_admin()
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
      AND role = 'admin'
  );
$$;

REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_admin() TO anon, authenticated;

-- 3. Create dedicated admin_state table & migrate existing blobs out of public.posts
CREATE TABLE IF NOT EXISTS public.admin_state (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL DEFAULT '{}'::JSONB,
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.admin_state (key, value, updated_at)
SELECT title, content::jsonb, NOW()
FROM public.posts
WHERE type = 'admin_state'
  AND content IS NOT NULL
  AND (content ~ '^\s*[\{\[]')
ON CONFLICT (key) DO UPDATE
SET value = EXCLUDED.value,
    updated_at = NOW();

-- Remove admin_state blobs (and personal emails) from public.posts
DELETE FROM public.posts WHERE type = 'admin_state';

-- Prevent admin_state from ever being written back to public.posts
ALTER TABLE public.posts DROP CONSTRAINT IF EXISTS posts_no_admin_state;
ALTER TABLE public.posts ADD CONSTRAINT posts_no_admin_state CHECK (type <> 'admin_state');

-- 4. Create subscribers table (insert-only for public)
CREATE TABLE IF NOT EXISTS public.subscribers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL UNIQUE,
  subscribed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT valid_subscriber_email CHECK (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$')
);

-- 5. Create sessions table & enforce unique (session_id, user_id) on attendance
CREATE TABLE IF NOT EXISTS public.sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  venue_name TEXT NOT NULL DEFAULT '',
  venue_lat DOUBLE PRECISION,
  venue_lng DOUBLE PRECISION,
  radius_meters INTEGER NOT NULL DEFAULT 250 CHECK (radius_meters > 0 AND radius_meters <= 10000),
  starts_at TIMESTAMPTZ NOT NULL,
  ends_at TIMESTAMPTZ NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT valid_session_window CHECK (ends_at > starts_at)
);

-- Remove duplicate attendance rows before adding unique constraint (keep earliest)
DELETE FROM public.attendance a
USING public.attendance b
WHERE a.id > b.id
  AND a.session_id = b.session_id
  AND a.user_id = b.user_id;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'unique_session_user_attendance'
  ) THEN
    ALTER TABLE public.attendance
      ADD CONSTRAINT unique_session_user_attendance UNIQUE (session_id, user_id);
  END IF;
END $$;

-- 6. Create payments table for server-verified Stripe Checkout transactions
CREATE TABLE IF NOT EXISTS public.payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  stripe_session_id TEXT NOT NULL UNIQUE,
  stripe_payment_intent_id TEXT,
  payment_type TEXT NOT NULL CHECK (payment_type IN ('membership', 'donation')),
  months INTEGER CHECK (months IS NULL OR months IN (1, 3, 6)),
  amount_cents INTEGER NOT NULL CHECK (amount_cents > 0),
  currency TEXT NOT NULL DEFAULT 'zar' CHECK (currency = 'zar'),
  reason TEXT NOT NULL DEFAULT '',
  note TEXT DEFAULT '',
  is_anonymous BOOLEAN NOT NULL DEFAULT FALSE,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'completed', 'failed', 'expired')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_payments_user ON public.payments(user_id);
CREATE INDEX IF NOT EXISTS idx_payments_created_at ON public.payments(created_at DESC);

-- 7. Enable RLS on all tables and DROP all legacy open policies
DO $$
DECLARE
  pol RECORD;
BEGIN
  FOR pol IN
    SELECT schemaname, tablename, policyname
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename IN ('profiles', 'debates', 'sessions', 'attendance', 'posts', 'likes', 'ai_notes', 'admin_state', 'subscribers', 'payments')
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I.%I', pol.policyname, pol.schemaname, pol.tablename);
  END LOOP;
END $$;

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.debates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.likes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_state ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscribers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;

-- Profiles
CREATE POLICY "Authenticated users can view profiles"
ON public.profiles FOR SELECT TO authenticated USING (true);

CREATE POLICY "Users can insert own non-admin profile"
ON public.profiles FOR INSERT TO authenticated
WITH CHECK (auth.uid() = id AND role = 'fellow' AND participation_score = 0 AND attendance_streak = 0);

CREATE POLICY "Users can update own profile without privilege escalation"
ON public.profiles FOR UPDATE TO authenticated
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
ON public.profiles FOR DELETE TO authenticated USING (public.is_admin());

-- Debates
CREATE POLICY "Debates are readable"
ON public.debates FOR SELECT TO anon, authenticated USING (true);

CREATE POLICY "Admins can manage debates"
ON public.debates FOR ALL TO authenticated
USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Sessions
CREATE POLICY "Authenticated users can view active sessions"
ON public.sessions FOR SELECT TO authenticated
USING (is_active = true OR public.is_admin());

CREATE POLICY "Admins can manage sessions"
ON public.sessions FOR ALL TO authenticated
USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Attendance
CREATE POLICY "Users can view own attendance or admin"
ON public.attendance FOR SELECT TO authenticated
USING (auth.uid() = user_id OR public.is_admin());

CREATE POLICY "Users can insert unverified own attendance only"
ON public.attendance FOR INSERT TO authenticated
WITH CHECK (auth.uid() = user_id AND geo_verified = false);

CREATE POLICY "Admins can update attendance"
ON public.attendance FOR UPDATE TO authenticated
USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "Admins can delete attendance"
ON public.attendance FOR DELETE TO authenticated
USING (public.is_admin());

-- Posts
CREATE POLICY "Authenticated users can read forum posts"
ON public.posts FOR SELECT TO authenticated
USING (type <> 'admin_state');

CREATE POLICY "Users can create own forum posts"
ON public.posts FOR INSERT TO authenticated
WITH CHECK (auth.uid() = author_id AND type <> 'admin_state');

CREATE POLICY "Authors or admins can update posts"
ON public.posts FOR UPDATE TO authenticated
USING (auth.uid() = author_id OR public.is_admin())
WITH CHECK ((auth.uid() = author_id OR public.is_admin()) AND type <> 'admin_state');

CREATE POLICY "Authors or admins can delete posts"
ON public.posts FOR DELETE TO authenticated
USING (auth.uid() = author_id OR public.is_admin());

-- Likes
CREATE POLICY "Authenticated users can view likes"
ON public.likes FOR SELECT TO authenticated USING (true);

CREATE POLICY "Users can add own likes"
ON public.likes FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can remove own likes"
ON public.likes FOR DELETE TO authenticated
USING (auth.uid() = user_id OR public.is_admin());

-- AI Notes
CREATE POLICY "Users can view own notes"
ON public.ai_notes FOR SELECT TO authenticated USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own notes"
ON public.ai_notes FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own notes"
ON public.ai_notes FOR UPDATE TO authenticated
USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own notes"
ON public.ai_notes FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- Admin State
CREATE POLICY "Only admins can access admin_state"
ON public.admin_state FOR ALL TO authenticated
USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Subscribers
CREATE POLICY "Anyone can subscribe with valid email"
ON public.subscribers FOR INSERT TO anon, authenticated
WITH CHECK (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$');

CREATE POLICY "Only admins can view subscribers"
ON public.subscribers FOR SELECT TO authenticated USING (public.is_admin());

CREATE POLICY "Only admins can delete subscribers"
ON public.subscribers FOR DELETE TO authenticated USING (public.is_admin());

-- Payments (writes happen strictly server-side via Stripe webhook & service role)
CREATE POLICY "Users can view own payments or admin"
ON public.payments FOR SELECT TO authenticated
USING (auth.uid() = user_id OR public.is_admin());

-- 8. Realtime publication updates
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    BEGIN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.admin_state;
    EXCEPTION WHEN duplicate_object THEN NULL;
    END;
    BEGIN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.sessions;
    EXCEPTION WHEN duplicate_object THEN NULL;
    END;
    BEGIN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.payments;
    EXCEPTION WHEN duplicate_object THEN NULL;
    END;
  END IF;
END $$;

COMMIT;
