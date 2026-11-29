-- =============================================================================
-- CareerPath: Security Hardening Rollback SQL
-- =============================================================================
-- WARNING:
--   Executing this rollback restores the ORIGINAL `supabase/schema.sql` and
--   `supabase/grants.sql` definitions, which re-introduces known security
--   vulnerabilities:
--     • `profiles` SELECT becomes USING (true) (publicly readable)
--     • `tests` & `test_questions` SELECT become USING (true) (exposes answer keys)
--     • `role`, `faculty_advisor_email`, and grading fields become client-mutable
--     • `handle_new_user()` trusts `raw_user_meta_data->>'role'`
--
--   RLS remains ENABLED on all 5 tables because `schema.sql` originally enabled
--   RLS on `profiles` (L35), `tests` (L302), `test_questions` (L329),
--   `test_sessions` (L352), and `test_submissions` (L382).
--
-- DO NOT EXECUTE AUTOMATICALLY — Run only if reverting hardening migration.
-- =============================================================================

BEGIN;

-- 1. Remove hardening triggers, RPC, and trigger functions
DROP TRIGGER IF EXISTS trg_protect_profile_server_fields ON public.profiles;
DROP TRIGGER IF EXISTS trg_prevent_profile_role_escalation ON public.profiles;
DROP FUNCTION IF EXISTS public.protect_profile_server_fields();
DROP FUNCTION IF EXISTS public.prevent_profile_role_escalation();

DROP TRIGGER IF EXISTS trg_protect_submission_grading_fields ON public.test_submissions;
DROP FUNCTION IF EXISTS public.protect_submission_grading_fields();

DROP FUNCTION IF EXISTS public.join_test_by_code(text);

-- 2. Restore original handle_new_user() and on_auth_user_created trigger from schema.sql
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, avatar_url, role)
  VALUES (
    new.id,
    new.email,
    new.raw_user_meta_data->>'full_name',
    new.raw_user_meta_data->>'avatar_url',
    coalesce(new.raw_user_meta_data->>'role', 'student')
  );
  RETURN new;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE PROCEDURE public.handle_new_user();

-- 3. Restore original profiles policies (schema.sql L37-47)
DROP POLICY IF EXISTS "Users can view own profile." ON public.profiles;
DROP POLICY IF EXISTS "Teachers can view advised or tested students." ON public.profiles;
DROP POLICY IF EXISTS "Public profiles are viewable by everyone." ON public.profiles;
CREATE POLICY "Public profiles are viewable by everyone."
  ON public.profiles FOR SELECT
  USING ( true );

DROP POLICY IF EXISTS "Users can insert their own profile." ON public.profiles;
CREATE POLICY "Users can insert their own profile."
  ON public.profiles FOR INSERT
  WITH CHECK ( auth.uid() = id );

DROP POLICY IF EXISTS "Users can update own profile." ON public.profiles;
CREATE POLICY "Users can update own profile."
  ON public.profiles FOR UPDATE
  USING ( auth.uid() = id );

-- 4. Restore original tests grants & policies (grants.sql L92-94, schema.sql L304-314)
GRANT SELECT ON public.tests TO anon;
GRANT SELECT, INSERT, UPDATE ON public.tests TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.tests TO service_role;

DROP POLICY IF EXISTS "Authenticated users can view tests" ON public.tests;
DROP POLICY IF EXISTS "Anyone can view tests" ON public.tests;
CREATE POLICY "Anyone can view tests"
  ON public.tests FOR SELECT
  USING ( true );

DROP POLICY IF EXISTS "Teachers can insert tests" ON public.tests;
CREATE POLICY "Teachers can insert tests"
  ON public.tests FOR INSERT
  WITH CHECK ( EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'teacher') );

DROP POLICY IF EXISTS "Teachers can update their own tests" ON public.tests;
CREATE POLICY "Teachers can update their own tests"
  ON public.tests FOR UPDATE
  USING ( creator_id = auth.uid() );

-- 5. Restore original test_questions grants & policies (grants.sql L103-105, schema.sql L331-337)
GRANT SELECT ON public.test_questions TO anon;
GRANT SELECT, INSERT, UPDATE ON public.test_questions TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.test_questions TO service_role;

DROP POLICY IF EXISTS "Creators and active test students can view test questions" ON public.test_questions;
DROP POLICY IF EXISTS "Anyone can view test questions" ON public.test_questions;
CREATE POLICY "Anyone can view test questions"
  ON public.test_questions FOR SELECT
  USING ( true );

DROP POLICY IF EXISTS "Teachers can insert test questions" ON public.test_questions;
CREATE POLICY "Teachers can insert test questions"
  ON public.test_questions FOR INSERT
  WITH CHECK ( EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'teacher') );

-- 6. Restore original test_sessions update policy (schema.sql L362-364)
DROP POLICY IF EXISTS "Students can update their own sessions" ON public.test_sessions;
CREATE POLICY "Students can update their own sessions"
  ON public.test_sessions FOR UPDATE
  USING ( auth.uid() = student_id );

-- 7. Ensure RLS enabled state matches schema.sql
ALTER TABLE public.profiles         ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tests            ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.test_questions   ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.test_sessions    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.test_submissions ENABLE ROW LEVEL SECURITY;

-- 8. Drop helper functions last (after policies depending on them are dropped)
DROP FUNCTION IF EXISTS public.is_teacher();
DROP FUNCTION IF EXISTS public.current_user_email();

COMMIT;
