-- =========================================================================
-- GOLDEN MINDS AFRICA - FULL APP SUPABASE SYNC MIGRATION
-- Run this idempotent script once in the Supabase SQL Editor for project
-- xstbuiishcldznuusshw (after supabase_migration.sql).
-- Replaces all localStorage-only data with RLS-protected Postgres tables.
-- =========================================================================

BEGIN;

-- Ensure helper exists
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

-- 1. Learning Hub Progress (per user, per session)
CREATE TABLE IF NOT EXISTS public.learning_progress (
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  session_id TEXT NOT NULL,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  quiz_score INTEGER NOT NULL DEFAULT 0 CHECK (quiz_score >= 0 AND quiz_score <= 100),
  quiz_attempted BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, session_id)
);

-- 2. Knowledge Vault Bookmarks (per user, per session)
CREATE TABLE IF NOT EXISTS public.user_bookmarks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  session_id TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, session_id)
);

-- 3. Personal Seminar Notes (per user, per session)
CREATE TABLE IF NOT EXISTS public.user_notes (
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  session_id TEXT NOT NULL,
  content TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, session_id)
);

-- 4. Final Leadership Brief Readiness Checklists
CREATE TABLE IF NOT EXISTS public.brief_checklists (
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  item_key TEXT NOT NULL,
  checked BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, item_key)
);

-- 5. Daily Study Sessions (Dashboard 30-day heatmap)
CREATE TABLE IF NOT EXISTS public.study_sessions (
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  study_date DATE NOT NULL,
  minutes INTEGER NOT NULL DEFAULT 0 CHECK (minutes >= 0 AND minutes <= 1440),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, study_date)
);

-- 6. User Preferences & Account Settings
CREATE TABLE IF NOT EXISTS public.user_settings (
  user_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  preferences JSONB NOT NULL DEFAULT '{}'::JSONB,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. Personal Custom Calendar Events
CREATE TABLE IF NOT EXISTS public.custom_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  event_date DATE NOT NULL,
  start_time TEXT NOT NULL,
  end_time TEXT NOT NULL,
  location TEXT NOT NULL DEFAULT 'Personal Study',
  description TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. Moderation Incident Reports
CREATE TABLE IF NOT EXISTS public.incident_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  target_name TEXT NOT NULL,
  reporter_name TEXT NOT NULL,
  description TEXT NOT NULL,
  channel TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending', 'Reviewed', 'Action Taken')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. Admin Security & Moderation Audit Logs
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  admin_name TEXT NOT NULL,
  action TEXT NOT NULL,
  target TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('Security', 'Mentors', 'Publications', 'Moderation', 'System')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. Official Fellow Certifications & Capstone Verifications
CREATE TABLE IF NOT EXISTS public.certifications (
  user_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  passed BOOLEAN NOT NULL DEFAULT FALSE,
  score INTEGER CHECK (score IS NULL OR (score >= 0 AND score <= 100)),
  certificate_code TEXT UNIQUE,
  capstone_brief TEXT DEFAULT '',
  awarded_at TIMESTAMPTZ
);

-- Ensure missing columns exist if any table was pre-created by an older schema
ALTER TABLE public.learning_progress
  ADD COLUMN IF NOT EXISTS is_read BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS quiz_score INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS quiz_attempted BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

ALTER TABLE public.user_bookmarks
  ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

ALTER TABLE public.user_notes
  ADD COLUMN IF NOT EXISTS content TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

ALTER TABLE public.brief_checklists
  ADD COLUMN IF NOT EXISTS checked BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

ALTER TABLE public.study_sessions
  ADD COLUMN IF NOT EXISTS minutes INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

ALTER TABLE public.user_settings
  ADD COLUMN IF NOT EXISTS preferences JSONB NOT NULL DEFAULT '{}'::JSONB,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

ALTER TABLE public.custom_events
  ADD COLUMN IF NOT EXISTS title TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS event_date DATE,
  ADD COLUMN IF NOT EXISTS start_time TEXT NOT NULL DEFAULT '15:00',
  ADD COLUMN IF NOT EXISTS end_time TEXT NOT NULL DEFAULT '16:00',
  ADD COLUMN IF NOT EXISTS location TEXT NOT NULL DEFAULT 'Personal Study',
  ADD COLUMN IF NOT EXISTS description TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

ALTER TABLE public.incident_reports
  ADD COLUMN IF NOT EXISTS reporter_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS target_name TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS reporter_name TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS description TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS channel TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'Pending',
  ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

ALTER TABLE public.audit_logs
  ADD COLUMN IF NOT EXISTS actor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS admin_name TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS action TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS target TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS category TEXT NOT NULL DEFAULT 'System',
  ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

ALTER TABLE public.certifications
  ADD COLUMN IF NOT EXISTS passed BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS score INTEGER,
  ADD COLUMN IF NOT EXISTS certificate_code TEXT,
  ADD COLUMN IF NOT EXISTS capstone_brief TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS awarded_at TIMESTAMPTZ;

-- Indexes for fast queries
CREATE INDEX IF NOT EXISTS idx_user_bookmarks_user ON public.user_bookmarks(user_id);
CREATE INDEX IF NOT EXISTS idx_study_sessions_date ON public.study_sessions(user_id, study_date DESC);
CREATE INDEX IF NOT EXISTS idx_custom_events_user_date ON public.custom_events(user_id, event_date);
CREATE INDEX IF NOT EXISTS idx_incident_reports_status ON public.incident_reports(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON public.audit_logs(created_at DESC);

-- Drop any pre-existing policies on the new tables before recreating them cleanly
DO $$
DECLARE
  pol RECORD;
BEGIN
  FOR pol IN
    SELECT schemaname, tablename, policyname
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename IN (
        'learning_progress',
        'user_bookmarks',
        'user_notes',
        'brief_checklists',
        'study_sessions',
        'user_settings',
        'custom_events',
        'incident_reports',
        'audit_logs',
        'certifications'
      )
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I.%I', pol.policyname, pol.schemaname, pol.tablename);
  END LOOP;
END $$;

-- Enable strict Row Level Security
ALTER TABLE public.learning_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_bookmarks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.brief_checklists ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.study_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.custom_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.incident_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.certifications ENABLE ROW LEVEL SECURITY;

-- Policies: learning_progress
CREATE POLICY "Users manage own learning progress"
ON public.learning_progress FOR ALL TO authenticated
USING (auth.uid() = user_id OR public.is_admin())
WITH CHECK (auth.uid() = user_id OR public.is_admin());

-- Policies: user_bookmarks
CREATE POLICY "Users manage own bookmarks"
ON public.user_bookmarks FOR ALL TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

-- Policies: user_notes
CREATE POLICY "Users manage own seminar notes"
ON public.user_notes FOR ALL TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

-- Policies: brief_checklists
CREATE POLICY "Users manage own brief checklist"
ON public.brief_checklists FOR ALL TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

-- Policies: study_sessions
CREATE POLICY "Users manage own study sessions"
ON public.study_sessions FOR ALL TO authenticated
USING (auth.uid() = user_id OR public.is_admin())
WITH CHECK (auth.uid() = user_id);

-- Policies: user_settings
CREATE POLICY "Users manage own settings"
ON public.user_settings FOR ALL TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

-- Policies: custom_events
CREATE POLICY "Users manage own custom events"
ON public.custom_events FOR ALL TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

-- Policies: incident_reports
CREATE POLICY "Authenticated users can file incident reports"
ON public.incident_reports FOR INSERT TO authenticated
WITH CHECK (reporter_id IS NULL OR reporter_id = auth.uid());

CREATE POLICY "Admins can view and manage incident reports"
ON public.incident_reports FOR SELECT TO authenticated
USING (public.is_admin() OR reporter_id = auth.uid());

CREATE POLICY "Admins can update incident reports"
ON public.incident_reports FOR UPDATE TO authenticated
USING (public.is_admin())
WITH CHECK (public.is_admin());

CREATE POLICY "Admins can delete incident reports"
ON public.incident_reports FOR DELETE TO authenticated
USING (public.is_admin());

-- Policies: audit_logs
CREATE POLICY "Admins can read audit logs"
ON public.audit_logs FOR SELECT TO authenticated
USING (public.is_admin());

CREATE POLICY "Authenticated users can append audit logs"
ON public.audit_logs FOR INSERT TO authenticated
WITH CHECK (public.is_admin() OR (actor_id = auth.uid() AND category = 'Moderation'));

CREATE POLICY "Admins can delete audit logs"
ON public.audit_logs FOR DELETE TO authenticated
USING (public.is_admin());

-- Policies: certifications
CREATE POLICY "Users can view own certification or admin"
ON public.certifications FOR SELECT TO authenticated
USING (auth.uid() = user_id OR public.is_admin());

CREATE POLICY "Users can submit own ungraded capstone or admin manage"
ON public.certifications FOR INSERT TO authenticated
WITH CHECK (public.is_admin() OR (auth.uid() = user_id AND passed = false AND score IS NULL));

CREATE POLICY "Users can update own pending capstone or admin manage"
ON public.certifications FOR UPDATE TO authenticated
USING (public.is_admin() OR (auth.uid() = user_id AND passed = false))
WITH CHECK (public.is_admin() OR (auth.uid() = user_id AND passed = false AND score IS NULL));

CREATE POLICY "Admins can delete certifications"
ON public.certifications FOR DELETE TO authenticated
USING (public.is_admin());

-- Add new tables to Supabase Realtime publication when present
DO $$
DECLARE
  tbl TEXT;
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    FOREACH tbl IN ARRAY ARRAY[
      'learning_progress',
      'user_bookmarks',
      'custom_events',
      'incident_reports',
      'audit_logs',
      'certifications'
    ]
    LOOP
      BEGIN
        EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', tbl);
      EXCEPTION WHEN duplicate_object THEN NULL;
      END;
    END LOOP;
  END IF;
END $$;

COMMIT;
