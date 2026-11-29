-- =============================================================================
-- CareerPath: Production Security Hardening Migration (Idempotent, Non-Destructive)
-- =============================================================================
-- PURPOSE
--   Applies the security hardening from supabase/schema_reviewed.sql onto an
--   existing Supabase project that was initialized with supabase/schema.sql.
--
-- SAFETY GUARANTEES
--   • Preserves ALL existing tables, columns, rows, and user data.
--   • Idempotent: safe to run multiple times (uses CREATE OR REPLACE, DROP IF EXISTS).
--   • Does NOT drop or truncate any table.
--   • Compatible with updated app routes:
--       - /api/auth/teacher-signup (uses service_role)
--       - /api/force-teacher (uses service_role)
--       - /api/exams/evaluate (uses service_role for answer_key & grading)
--       - /test/[code]/session (selects id, test_id, type, content, test_cases only)
--
-- DO NOT RUN AUTOMATICALLY — Review and execute in Supabase SQL Editor.
-- =============================================================================

BEGIN;

-- ── 1. Helper Functions (SECURITY DEFINER with pinned search_path) ───────────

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

REVOKE ALL ON FUNCTION public.is_teacher() FROM public;
GRANT EXECUTE ON FUNCTION public.is_teacher() TO authenticated;

REVOKE ALL ON FUNCTION public.current_user_email() FROM public;
GRANT EXECUTE ON FUNCTION public.current_user_email() TO authenticated;

-- ── 2. Backfill any auth.users missing a public.profiles row ─────────────────

INSERT INTO public.profiles (id, email, role)
SELECT
    u.id,
    u.email,
    COALESCE(u.raw_user_meta_data->>'role', 'student') AS role
FROM auth.users u
WHERE NOT EXISTS (
    SELECT 1 FROM public.profiles p WHERE p.id = u.id
)
ON CONFLICT (id) DO NOTHING;

-- ── 3. Harden handle_new_user() trigger (always defaults role to 'student') ──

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

-- ── 4. Prevent client-side profile role escalation ───────────────────────────

CREATE OR REPLACE FUNCTION public.prevent_profile_role_escalation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF new.role IS DISTINCT FROM old.role THEN
    IF coalesce(auth.role(), '') <> 'service_role' THEN
      RAISE EXCEPTION 'Insufficient privileges to modify profile role';
    END IF;
  END IF;
  RETURN new;
END;
$$;

DROP TRIGGER IF EXISTS trg_prevent_profile_role_escalation ON public.profiles;
CREATE TRIGGER trg_prevent_profile_role_escalation
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE PROCEDURE public.prevent_profile_role_escalation();

-- ── 5. Profiles RLS: restrict SELECT to owner + advising/testing teachers ────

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
  );

DROP POLICY IF EXISTS "Users can update own profile." ON public.profiles;
CREATE POLICY "Users can update own profile."
  ON public.profiles FOR UPDATE
  USING ( auth.uid() = id )
  WITH CHECK ( auth.uid() = id );

-- ── 6. Tests & Test Questions: protect answer keys ───────────────────────────

DROP POLICY IF EXISTS "Anyone can view tests" ON public.tests;
DROP POLICY IF EXISTS "Authenticated users can view tests" ON public.tests;
CREATE POLICY "Authenticated users can view tests"
  ON public.tests FOR SELECT
  USING ( auth.role() = 'authenticated' );

-- Column-level protection on test_questions: authenticated users cannot read `answer`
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

-- ── 7. Protect test_submissions grading fields from client-side tampering ────

CREATE OR REPLACE FUNCTION public.protect_submission_grading_fields()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF coalesce(auth.role(), '') <> 'service_role' THEN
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

-- =============================================================================
-- ROLLBACK NOTES (if needed)
-- =============================================================================
-- • To revert column-level restriction on test_questions:
--     GRANT SELECT ON public.test_questions TO authenticated;
-- • To remove role/grading triggers:
--     DROP TRIGGER IF EXISTS trg_prevent_profile_role_escalation ON public.profiles;
--     DROP TRIGGER IF EXISTS trg_protect_submission_grading_fields ON public.test_submissions;
-- =============================================================================
