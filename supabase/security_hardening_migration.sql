-- =============================================================================
-- CareerPath: Production Security Hardening Migration (Idempotent, Non-Destructive)
-- =============================================================================
-- PURPOSE
--   Hardens an existing Supabase database initialized with `supabase/schema.sql`
--   and `supabase/grants.sql`.
--
-- SAFETY GUARANTEES
--   • Preserves ALL existing tables, columns, rows, and user data.
--   • Idempotent: safe to run multiple times (CREATE OR REPLACE, DROP IF EXISTS).
--   • Does NOT drop or truncate any table.
--
-- DO NOT EXECUTE AUTOMATICALLY — Review and run in Supabase SQL Editor.
-- =============================================================================

BEGIN;

-- ── 1. Explicitly Enable RLS on All Sensitive Tables ─────────────────────────

ALTER TABLE public.profiles         ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tests            ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.test_questions   ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.test_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.test_sessions    ENABLE ROW LEVEL SECURITY;

-- ── 2. Helper Functions (SECURITY DEFINER with pinned search_path) ───────────

CREATE OR REPLACE FUNCTION public.is_teacher()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = auth.uid()
      AND role = 'teacher'
  );
$$;

CREATE OR REPLACE FUNCTION public.current_user_email()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT email
  FROM public.profiles
  WHERE id = auth.uid();
$$;

REVOKE ALL ON FUNCTION public.is_teacher() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.is_teacher() TO authenticated;

REVOKE ALL ON FUNCTION public.current_user_email() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.current_user_email() TO authenticated;

-- ── 3. Backfill Missing Profiles (ALWAYS 'student' — never trust metadata) ───

INSERT INTO public.profiles (id, email, role)
SELECT
    u.id,
    u.email,
    'student' AS role
FROM auth.users u
WHERE NOT EXISTS (
    SELECT 1 FROM public.profiles p WHERE p.id = u.id
)
ON CONFLICT (id) DO NOTHING;

-- ── 4. Harden handle_new_user() Trigger (ALWAYS defaults role to 'student') ──

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, avatar_url, role)
  VALUES (
    new.id,
    new.email,
    new.raw_user_meta_data->>'full_name',
    new.raw_user_meta_data->>'avatar_url',
    'student'
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN new;
END;
$$;

REVOKE ALL ON FUNCTION public.handle_new_user() FROM public, anon, authenticated;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE PROCEDURE public.handle_new_user();

-- ── 5. Fail-Closed Trigger: Protect Server-Managed Profile Fields ────────────
-- Protects `role` and `faculty_advisor_email` from client modification.
-- Fail-closed: ONLY `service_role` JWT OR a direct admin SQL session (where
-- PostgREST JWT role is NULL and `session_user` is postgres/supabase_admin)
-- may bypass. Never uses `current_user` inside SECURITY DEFINER.

CREATE OR REPLACE FUNCTION public.protect_profile_server_fields()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  jwt_role text := NULLIF(coalesce(auth.role(), ''), '');
  is_trusted_admin boolean := (
    jwt_role = 'service_role'
    OR (jwt_role IS NULL AND session_user IN ('postgres', 'supabase_admin'))
  );
BEGIN
  IF NOT is_trusted_admin THEN
    IF new.role IS DISTINCT FROM old.role THEN
      RAISE EXCEPTION 'Insufficient privileges to modify profile role';
    END IF;
    IF new.faculty_advisor_email IS DISTINCT FROM old.faculty_advisor_email THEN
      RAISE EXCEPTION 'Insufficient privileges to modify faculty_advisor_email';
    END IF;
  END IF;
  RETURN new;
END;
$$;

DROP TRIGGER IF EXISTS trg_prevent_profile_role_escalation ON public.profiles;
DROP TRIGGER IF EXISTS trg_protect_profile_server_fields ON public.profiles;
CREATE TRIGGER trg_protect_profile_server_fields
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE PROCEDURE public.protect_profile_server_fields();

-- ── 6. Profiles RLS: Owner + Authorized Advising / Testing Teachers Only ─────

DROP POLICY IF EXISTS "Public profiles are viewable by everyone." ON public.profiles;
DROP POLICY IF EXISTS "Users can view own profile." ON public.profiles;
DROP POLICY IF EXISTS "Teachers can view advised or tested students." ON public.profiles;

CREATE POLICY "Users can view own profile."
  ON public.profiles FOR SELECT
  USING ( auth.uid() = id );

CREATE POLICY "Teachers can view advised or tested students."
  ON public.profiles FOR SELECT
  USING (
    public.is_teacher()
    AND (
      (
        faculty_advisor_email IS NOT NULL
        AND lower(faculty_advisor_email) = lower(coalesce(public.current_user_email(), ''))
      )
      OR EXISTS (
        SELECT 1
        FROM public.test_sessions s
        JOIN public.tests t ON t.id = s.test_id
        WHERE s.student_id = profiles.id
          AND t.creator_id = auth.uid()
      )
    )
  );

DROP POLICY IF EXISTS "Users can insert their own profile." ON public.profiles;
CREATE POLICY "Users can insert their own profile."
  ON public.profiles FOR INSERT
  WITH CHECK (
    auth.uid() = id
    AND role = 'student'
    AND faculty_advisor_email IS NULL
  );

DROP POLICY IF EXISTS "Users can update own profile." ON public.profiles;
CREATE POLICY "Users can update own profile."
  ON public.profiles FOR UPDATE
  USING ( auth.uid() = id )
  WITH CHECK ( auth.uid() = id );

-- ── 7. Tests RLS & Grants: Creator or Enrolled Session Students Only ─────────

REVOKE SELECT ON public.tests FROM public, anon;
GRANT SELECT, INSERT, UPDATE ON public.tests TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.tests TO service_role;

DROP POLICY IF EXISTS "Anyone can view tests" ON public.tests;
DROP POLICY IF EXISTS "Authenticated users can view tests" ON public.tests;
CREATE POLICY "Authenticated users can view tests"
  ON public.tests FOR SELECT
  USING (
    creator_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.test_sessions s
      WHERE s.test_id = tests.id
        AND s.student_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Teachers can insert tests" ON public.tests;
CREATE POLICY "Teachers can insert tests"
  ON public.tests FOR INSERT
  WITH CHECK (
    creator_id = auth.uid()
    AND public.is_teacher()
  );

DROP POLICY IF EXISTS "Teachers can update their own tests" ON public.tests;
CREATE POLICY "Teachers can update their own tests"
  ON public.tests FOR UPDATE
  USING ( creator_id = auth.uid() )
  WITH CHECK ( creator_id = auth.uid() );

-- ── 8. Secure join_test_by_code RPC (Students Join Without Browsing Tests) ───

CREATE OR REPLACE FUNCTION public.join_test_by_code(p_code text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_code text := upper(trim(coalesce(p_code, '')));
  v_test record;
  v_session record;
  v_unbanned boolean := false;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Unauthorized' USING ERRCODE = '42501';
  END IF;

  IF length(v_code) <> 6 THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Please enter a valid 6-letter code.');
  END IF;

  SELECT id, status, configuration
    INTO v_test
    FROM public.tests
   WHERE upper(code) = v_code
   LIMIT 1;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Test not found. Please check your code.');
  END IF;

  IF v_test.status = 'completed' THEN
    RETURN jsonb_build_object('ok', false, 'error', 'This test has already been completed.');
  END IF;

  SELECT id, status, completed_at
    INTO v_session
    FROM public.test_sessions
   WHERE test_id = v_test.id
     AND student_id = v_uid
   LIMIT 1;

  IF FOUND THEN
    IF v_session.status = 'completed' AND v_session.completed_at IS NULL THEN
      SELECT EXISTS (
        SELECT 1
        FROM jsonb_array_elements_text(coalesce(v_test.configuration->'unbanned', '[]'::jsonb)) AS u(val)
        WHERE u.val = v_uid::text
      ) INTO v_unbanned;

      IF NOT v_unbanned THEN
        RETURN jsonb_build_object('ok', false, 'error', 'You have been blocked from this test due to malpractice.');
      END IF;

      UPDATE public.test_sessions
         SET status = 'in_progress', completed_at = NULL
       WHERE id = v_session.id
       RETURNING id, status, completed_at INTO v_session;
    ELSIF v_session.status = 'completed' AND v_session.completed_at IS NOT NULL THEN
      RETURN jsonb_build_object('ok', false, 'error', 'You have already completed this test.');
    END IF;
  ELSE
    INSERT INTO public.test_sessions (test_id, student_id, status)
    VALUES (v_test.id, v_uid, 'joined')
    ON CONFLICT (test_id, student_id) DO NOTHING;

    SELECT id, status, completed_at
      INTO v_session
      FROM public.test_sessions
     WHERE test_id = v_test.id
       AND student_id = v_uid
     LIMIT 1;
  END IF;

  RETURN jsonb_build_object(
    'ok', true,
    'test_id', v_test.id,
    'test_status', v_test.status,
    'session_id', v_session.id,
    'session_status', v_session.status
  );
END;
$$;

REVOKE ALL ON FUNCTION public.join_test_by_code(text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.join_test_by_code(text) TO authenticated;

-- ── 9. Test Questions: Column-Level Answer Key Protection + Scoped RLS ───────

REVOKE SELECT ON public.test_questions FROM public, anon, authenticated;
GRANT SELECT (id, test_id, type, content, test_cases, created_at)
  ON public.test_questions TO authenticated;
GRANT SELECT ON public.test_questions TO service_role;

DROP POLICY IF EXISTS "Anyone can view test questions" ON public.test_questions;
DROP POLICY IF EXISTS "Creators and active test students can view test questions" ON public.test_questions;
CREATE POLICY "Creators and active test students can view test questions"
  ON public.test_questions FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.tests t
      WHERE t.id = test_questions.test_id
        AND t.creator_id = auth.uid()
    )
    OR EXISTS (
      SELECT 1
      FROM public.test_sessions s
      JOIN public.tests t ON t.id = s.test_id
      WHERE s.test_id = test_questions.test_id
        AND s.student_id = auth.uid()
        AND t.status IN ('started', 'completed')
    )
  );

DROP POLICY IF EXISTS "Teachers can insert test questions" ON public.test_questions;
CREATE POLICY "Teachers can insert test questions"
  ON public.test_questions FOR INSERT
  WITH CHECK (
    public.is_teacher()
    AND EXISTS (
      SELECT 1 FROM public.tests t
      WHERE t.id = test_questions.test_id
        AND t.creator_id = auth.uid()
    )
  );

-- ── 10. Fail-Closed Trigger: Protect Test Submission Grading Fields ──────────

DROP POLICY IF EXISTS "Students can update their own sessions" ON public.test_sessions;
CREATE POLICY "Students can update their own sessions"
  ON public.test_sessions FOR UPDATE
  USING ( auth.uid() = student_id )
  WITH CHECK ( auth.uid() = student_id );

CREATE OR REPLACE FUNCTION public.protect_submission_grading_fields()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  jwt_role text := NULLIF(coalesce(auth.role(), ''), '');
  is_trusted_admin boolean := (
    jwt_role = 'service_role'
    OR (jwt_role IS NULL AND session_user IN ('postgres', 'supabase_admin'))
  );
BEGIN
  IF NOT is_trusted_admin THEN
    IF (new.is_correct IS DISTINCT FROM old.is_correct)
       OR (new.score IS DISTINCT FROM old.score)
       OR (new.ai_evaluation IS DISTINCT FROM old.ai_evaluation) THEN
      RAISE EXCEPTION 'Only authorized evaluation service may modify grading fields';
    END IF;
  END IF;
  RETURN new;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_submission_grading_fields ON public.test_submissions;
CREATE TRIGGER trg_protect_submission_grading_fields
  BEFORE UPDATE ON public.test_submissions
  FOR EACH ROW EXECUTE PROCEDURE public.protect_submission_grading_fields();

COMMIT;
