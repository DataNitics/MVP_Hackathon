
-- =============================================================================
-- CareerPath: Production Security Verification
-- =============================================================================
-- Run AFTER security_hardening_migration.sql.
--
-- This script:
--   1. Checks RLS on all five sensitive tables.
--   2. Lists every policy, including USING and WITH CHECK.
--   3. Flags broad permissive policies for manual review.
--   4. Checks test_questions.answer privileges.
--   5. Checks function permissions and SECURITY DEFINER configuration.
--   6. Checks required triggers and their enabled state.
--   7. Runs limited trigger simulations inside a transaction and rolls back.
--
-- IMPORTANT:
--   - set_config('request.jwt.claim.role', ...) does NOT simulate a complete
--     Supabase API request or prove RLS enforcement.
--   - SQL Editor may execute as a privileged database administrator.
--   - Real user authorization must also be tested using actual Supabase JWTs.
-- =============================================================================


-- =============================================================================
-- 1. RLS ENABLEMENT: EXPLICIT PASS / FAIL
-- =============================================================================

WITH required_tables(table_name) AS (
    VALUES
      ('profiles'),
      ('tests'),
      ('test_questions'),
      ('test_submissions'),
      ('test_sessions')
)
SELECT
    r.table_name,
    COALESCE(c.relrowsecurity, false) AS rls_enabled,
    COALESCE(c.relforcerowsecurity, false) AS force_rls,
    CASE
      WHEN c.oid IS NULL THEN 'FAIL - TABLE MISSING'
      WHEN c.relrowsecurity THEN 'PASS'
      ELSE 'FAIL - RLS DISABLED'
    END AS result
FROM required_tables r
LEFT JOIN pg_namespace n
    ON n.nspname = 'public'
LEFT JOIN pg_class c
    ON c.relnamespace = n.oid
   AND c.relname = r.table_name
   AND c.relkind IN ('r', 'p')
ORDER BY r.table_name;


-- =============================================================================
-- 2. COMPLETE RLS POLICY INVENTORY
-- =============================================================================

SELECT
    tablename,
    policyname,
    permissive,
    roles,
    cmd,
    qual AS using_expression,
    with_check AS with_check_expression
FROM pg_policies
WHERE schemaname = 'public'
  AND tablename IN (
      'profiles',
      'tests',
      'test_questions',
      'test_submissions',
      'test_sessions'
  )
ORDER BY tablename, cmd, policyname;


-- =============================================================================
-- 3. FLAG BROAD PERMISSIVE POLICIES FOR MANUAL REVIEW
-- =============================================================================

SELECT
    tablename,
    policyname,
    cmd,
    roles,
    qual,
    with_check,
    CASE
      WHEN permissive = 'PERMISSIVE'
       AND (
         lower(trim(coalesce(qual, ''))) IN ('true', '(true)')
         OR lower(trim(coalesce(with_check, ''))) IN ('true', '(true)')
       )
      THEN 'FAIL - UNCONDITIONALLY PERMISSIVE'
      WHEN permissive = 'PERMISSIVE'
      THEN 'REVIEW - PERMISSIVE POLICY'
      ELSE 'REVIEW - RESTRICTIVE POLICY'
    END AS review_result
FROM pg_policies
WHERE schemaname = 'public'
  AND tablename IN (
      'profiles',
      'tests',
      'test_questions',
      'test_submissions',
      'test_sessions'
  )
ORDER BY tablename, policyname;

-- NOTE:
-- A policy that is not literally TRUE can still be too broad.
-- Review every permissive policy manually, including expressions involving
-- auth.uid(), joins, functions, and subqueries.


-- =============================================================================
-- 4. ANSWER-KEY COLUMN PRIVILEGES
-- =============================================================================

WITH expected_roles(role_name) AS (
    VALUES
      ('PUBLIC'),
      ('anon'),
      ('authenticated'),
      ('service_role')
),
actual_privileges AS (
    SELECT
        CASE
          WHEN grantee = 'PUBLIC' THEN 'PUBLIC'
          ELSE grantee
        END AS role_name,
        bool_or(privilege_type = 'SELECT') AS has_select
    FROM information_schema.column_privileges
    WHERE table_schema = 'public'
      AND table_name = 'test_questions'
      AND column_name = 'answer'
    GROUP BY grantee
)
SELECT
    e.role_name,
    COALESCE(a.has_select, false) AS has_select,
    CASE
      WHEN e.role_name IN ('PUBLIC', 'anon', 'authenticated')
       AND COALESCE(a.has_select, false)
      THEN 'FAIL - ANSWER EXPOSED'
      WHEN e.role_name = 'service_role'
       AND NOT COALESCE(a.has_select, false)
      THEN 'FAIL - SERVICE ACCESS MISSING'
      ELSE 'PASS'
    END AS result
FROM expected_roles e
LEFT JOIN actual_privileges a
    ON a.role_name = e.role_name
ORDER BY e.role_name;


-- =============================================================================
-- 5. TABLE-LEVEL SELECT PRIVILEGES ON TEST QUESTIONS
-- =============================================================================

WITH expected_roles(role_name) AS (
    VALUES
      ('PUBLIC'),
      ('anon'),
      ('authenticated'),
      ('service_role')
),
actual AS (
    SELECT
        grantee AS role_name,
        bool_or(privilege_type = 'SELECT') AS has_select
    FROM information_schema.table_privileges
    WHERE table_schema = 'public'
      AND table_name = 'test_questions'
    GROUP BY grantee
)
SELECT
    e.role_name,
    COALESCE(a.has_select, false) AS table_select,
    CASE
      WHEN e.role_name IN ('PUBLIC', 'anon', 'authenticated')
       AND COALESCE(a.has_select, false)
      THEN 'REVIEW - TABLE SELECT GRANTED'
      WHEN e.role_name = 'service_role'
       AND NOT COALESCE(a.has_select, false)
      THEN 'FAIL - SERVICE TABLE SELECT MISSING'
      ELSE 'PASS'
    END AS result
FROM expected_roles e
LEFT JOIN actual a
    ON a.role_name = e.role_name
ORDER BY e.role_name;

-- NOTE:
-- Authenticated users may legitimately have table SELECT privilege while
-- lacking SELECT on the answer column. Verify both checks together.


-- =============================================================================
-- 6. FUNCTION SECURITY CONFIGURATION
-- =============================================================================

WITH required_functions(function_name, argument_types) AS (
    VALUES
      ('join_test_by_code', 'text'),
      ('is_teacher', ''),
      ('current_user_email', ''),
      ('handle_new_user', ''),
      ('protect_profile_server_fields', ''),
      ('protect_submission_grading_fields', '')
)
SELECT
    r.function_name,
    p.oid::regprocedure AS function_signature,
    p.prosecdef AS security_definer,
    p.proconfig AS function_configuration,
    CASE
      WHEN p.oid IS NULL THEN 'FAIL - FUNCTION MISSING'
      WHEN NOT p.prosecdef THEN 'FAIL - NOT SECURITY DEFINER'
      WHEN NOT EXISTS (
          SELECT 1
          FROM unnest(p.proconfig) cfg
          WHERE cfg LIKE 'search_path=%'
      ) THEN 'FAIL - SEARCH_PATH NOT PINNED'
      ELSE 'PASS - CONFIGURATION'
    END AS result
FROM required_functions r
LEFT JOIN pg_namespace n
    ON n.nspname = 'public'
LEFT JOIN pg_proc p
    ON p.pronamespace = n.oid
   AND p.proname = r.function_name
   AND pg_get_function_identity_arguments(p.oid) = r.argument_types
ORDER BY r.function_name;

-- NOTE:
-- Inspect function bodies manually for safe dynamic SQL, authorization,
-- input validation, and unintended data exposure.


-- =============================================================================
-- 7. FUNCTION EXECUTE PRIVILEGES
-- =============================================================================

WITH expected(function_name, argument_types, role_name, should_execute) AS (
    VALUES
      ('join_test_by_code', 'text', 'authenticated', true),
      ('join_test_by_code', 'text', 'anon', false),
      ('is_teacher', '', 'authenticated', true),
      ('is_teacher', '', 'anon', false),
      ('current_user_email', '', 'authenticated', true),
      ('current_user_email', '', 'anon', false)
)
SELECT
    e.function_name,
    e.role_name,
    e.should_execute,
    CASE
      WHEN p.oid IS NULL THEN 'FAIL - FUNCTION MISSING'
      WHEN has_function_privilege(
          e.role_name,
          p.oid,
          'EXECUTE'
      ) = e.should_execute THEN 'PASS'
      ELSE 'FAIL - EXECUTE PRIVILEGE MISMATCH'
    END AS result
FROM expected e
LEFT JOIN pg_namespace n
    ON n.nspname = 'public'
LEFT JOIN pg_proc p
    ON p.pronamespace = n.oid
   AND p.proname = e.function_name
   AND pg_get_function_identity_arguments(p.oid) = e.argument_types
ORDER BY e.function_name, e.role_name;


-- =============================================================================
-- 8. REQUIRED TRIGGER STATUS
-- =============================================================================

WITH required_triggers(table_name, trigger_name, table_schema) AS (
    VALUES
      ('profiles', 'trg_protect_profile_server_fields', 'public'),
      ('test_submissions', 'trg_protect_submission_grading_fields', 'public'),
      ('users', 'on_auth_user_created', 'auth')
)
SELECT
    r.table_schema,
    r.table_name,
    r.trigger_name,
    t.tgenabled,
    CASE
      WHEN t.oid IS NULL THEN 'FAIL - TRIGGER MISSING'
      WHEN t.tgenabled = 'D' THEN 'FAIL - TRIGGER DISABLED'
      ELSE 'PASS'
    END AS result
FROM required_triggers r
LEFT JOIN pg_namespace n
    ON n.nspname = r.table_schema
LEFT JOIN pg_class c
    ON c.relnamespace = n.oid
   AND c.relname = r.table_name
LEFT JOIN pg_trigger t
    ON t.tgrelid = c.oid
   AND t.tgname = r.trigger_name
   AND NOT t.tgisinternal
ORDER BY r.table_schema, r.table_name;


-- =============================================================================
-- 9. TRIGGER DEFINITIONS
-- =============================================================================

SELECT
    n.nspname AS schema_name,
    c.relname AS table_name,
    t.tgname AS trigger_name,
    pg_get_triggerdef(t.oid) AS trigger_definition,
    p.proname AS function_name,
    pg_get_functiondef(p.oid) AS function_definition
FROM pg_trigger t
JOIN pg_class c
    ON c.oid = t.tgrelid
JOIN pg_namespace n
    ON n.oid = c.relnamespace
JOIN pg_proc p
    ON p.oid = t.tgfoid
WHERE NOT t.tgisinternal
  AND (
      (n.nspname = 'public'
       AND c.relname IN ('profiles', 'test_submissions'))
      OR
      (n.nspname = 'auth' AND c.relname = 'users')
  )
ORDER BY n.nspname, c.relname, t.tgname;


-- =============================================================================
-- 10. PROFILE ROLE DISTRIBUTION
-- =============================================================================

SELECT
    role,
    COUNT(*) AS profile_count
FROM public.profiles
GROUP BY role
ORDER BY role;

-- Review all teacher accounts against your authorized teacher records.
-- Do not assume that every existing teacher role is legitimate.


-- =============================================================================
-- 11. DATABASE-LEVEL TRIGGER SIMULATION
-- =============================================================================
-- This tests trigger behavior using transaction-local JWT claim settings.
-- It does NOT simulate a complete Supabase API request or prove RLS behavior.
--
-- It intentionally tests unauthorized updates. The final test mutation is
-- rolled back using an exception caught inside the DO block.
--
-- Run as a trusted database administrator with a profile row available.
-- =============================================================================

DO $$
DECLARE
    v_sample_id uuid;
    v_blocked boolean;
BEGIN
    SELECT id
    INTO v_sample_id
    FROM public.profiles
    LIMIT 1;

    IF v_sample_id IS NULL THEN
        RAISE NOTICE 'SKIPPED - No profile row available for trigger simulation';
        RETURN;
    END IF;

    -- A. Authenticated must not change role.
    PERFORM set_config(
        'request.jwt.claim.role',
        'authenticated',
        true
    );

    v_blocked := false;

    BEGIN
        UPDATE public.profiles
        SET role = 'teacher'
        WHERE id = v_sample_id;
    EXCEPTION WHEN OTHERS THEN
        v_blocked := true;
    END;

    IF NOT v_blocked THEN
        RAISE EXCEPTION 'FAIL - authenticated changed role';
    END IF;

    -- B. Anon must not change faculty_advisor_email.
    PERFORM set_config(
        'request.jwt.claim.role',
        'anon',
        true
    );

    v_blocked := false;

    BEGIN
        UPDATE public.profiles
        SET faculty_advisor_email = 'unauthorized@example.com'
        WHERE id = v_sample_id;
    EXCEPTION WHEN OTHERS THEN
        v_blocked := true;
    END;

    IF NOT v_blocked THEN
        RAISE EXCEPTION 'FAIL - anon changed faculty_advisor_email';
    END IF;

    -- C. Unexpected role must be rejected.
    PERFORM set_config(
        'request.jwt.claim.role',
        'unexpected_role',
        true
    );

    v_blocked := false;

    BEGIN
        UPDATE public.profiles
        SET role = 'teacher'
        WHERE id = v_sample_id;
    EXCEPTION WHEN OTHERS THEN
        v_blocked := true;
    END;

    IF NOT v_blocked THEN
        RAISE EXCEPTION 'FAIL - unexpected role changed profile role';
    END IF;

    RAISE NOTICE
      'PASS - Unauthorized simulated trigger updates were rejected.';

    -- D. Service role should be allowed to modify protected fields.
    -- Use a nested exception block to force rollback of this test mutation.
    PERFORM set_config(
        'request.jwt.claim.role',
        'service_role',
        true
    );

    BEGIN
        UPDATE public.profiles
        SET updated_at = now()
        WHERE id = v_sample_id;

        -- This does NOT test protected fields. A separate controlled
        -- integration test must verify service_role changing role and
        -- faculty_advisor_email.
        RAISE NOTICE
          'NOTICE - Service role ordinary update succeeded.';
    END;

    -- Force rollback of all updates in this DO block.
    RAISE EXCEPTION '__verification_rollback__'
      USING ERRCODE = 'P0001';

EXCEPTION
    WHEN SQLSTATE 'P0001' THEN
        IF SQLERRM = '__verification_rollback__' THEN
            RAISE NOTICE
              'PASS - Trigger simulation transaction rolled back.';
        ELSE
            RAISE;
        END IF;
END;
$$;


-- =============================================================================
-- 12. REQUIRED REAL SUPABASE API INTEGRATION TESTS
-- =============================================================================
-- These tests CANNOT be proven by this SQL Editor script.
--
-- Use actual Supabase client requests with separate real user sessions/JWTs.
--
-- [ ] Student A cannot SELECT Student B's profile.
-- [ ] Student A cannot UPDATE their role to teacher.
-- [ ] Student A cannot UPDATE faculty_advisor_email.
-- [ ] Student A cannot SELECT test_questions.answer.
-- [ ] Student A cannot read unpublished tests without joining.
-- [ ] Student A can join a valid test through join_test_by_code.
-- [ ] Invalid test codes are rejected.
-- [ ] Unavailable tests are rejected.
-- [ ] Repeated joins do not create duplicate sessions.
-- [ ] Student A cannot modify grading fields.
-- [ ] Authorized evaluation service can read answers and grade submissions.
-- [ ] Teacher can read advised students.
-- [ ] Teacher can read students who took that teacher's tests.
-- [ ] Teacher cannot read unrelated students.
-- [ ] New users with metadata role='teacher' receive student role.
--
-- Record actual HTTP status codes and returned data for each test.
--
-- =============================================================================
-- END OF VERIFICATION SCRIPT
-- =============================================================================
