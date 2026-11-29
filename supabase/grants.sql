-- =============================================================================
-- CareerPath: PostgREST table-level grants
-- =============================================================================
-- WHY THIS FILE EXISTS
-- -----------------------------------
-- PostgreSQL requires explicit table-level GRANT statements before Row Level
-- Security (RLS) policies are even evaluated. Without these grants every
-- PostgREST request returns: 42501 permission denied for table <name>
--
-- schema.sql created all 15 tables and all RLS policies but was missing the
-- GRANT statements. This file adds only the missing grants; it is safe to run
-- against an existing Supabase project without re-creating or dropping tables.
--
-- HOW TO RUN
-- -----------------------------------
-- 1. Open your Supabase project in the dashboard.
-- 2. Go to SQL Editor → New query.
-- 3. Paste the entire contents of this file and click RUN.
-- 4. Verify /api/health returns "auth ok, db ok".
--
-- GRANT STRATEGY
-- -----------------------------------
-- • anon role      : read-only access to fully public data only
--                   (public coding challenges, tests, test questions)
-- • authenticated  : access to own rows as governed by RLS policies
--                   (all personal data tables)
-- • service_role   : bypasses RLS; full access for backend server operations
--                   (all tables — needed for SECURITY DEFINER functions,
--                   admin operations, and health checks)
-- =============================================================================

-- ── Schema usage ────────────────────────────────────────────────────────────
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;

-- ── profiles ────────────────────────────────────────────────────────────────
-- RLS: SELECT = own row only (public viewable policy removed in schema_reviewed.sql)
--      INSERT/UPDATE = own row only
GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.profiles TO service_role;

-- ── career_selections ────────────────────────────────────────────────────────
-- RLS: SELECT/INSERT/UPDATE = own rows only
GRANT SELECT, INSERT, UPDATE ON public.career_selections TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.career_selections TO service_role;

-- ── user_assessments ─────────────────────────────────────────────────────────
-- RLS: SELECT/INSERT = own rows only
GRANT SELECT, INSERT ON public.user_assessments TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_assessments TO service_role;

-- ── skills_gap_analysis ───────────────────────────────────────────────────────
-- RLS: SELECT/INSERT = own rows only
GRANT SELECT, INSERT ON public.skills_gap_analysis TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.skills_gap_analysis TO service_role;

-- ── coding_challenges ─────────────────────────────────────────────────────────
-- RLS: SELECT = own or is_public=true (all logged-in users can browse public challenges)
--      INSERT = authenticated (own challenges only via RLS)
-- anon gets SELECT so unauthenticated visitors can browse the public challenge list
GRANT SELECT ON public.coding_challenges TO anon;
GRANT SELECT, INSERT ON public.coding_challenges TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.coding_challenges TO service_role;

-- ── coding_submissions ────────────────────────────────────────────────────────
-- RLS: SELECT/INSERT = own rows only
GRANT SELECT, INSERT ON public.coding_submissions TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.coding_submissions TO service_role;

-- ── resume_analyses ───────────────────────────────────────────────────────────
-- RLS: SELECT/INSERT = own rows only
GRANT SELECT, INSERT ON public.resume_analyses TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.resume_analyses TO service_role;

-- ── chat_history ──────────────────────────────────────────────────────────────
-- RLS: SELECT/INSERT = own rows only
GRANT SELECT, INSERT ON public.chat_history TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.chat_history TO service_role;

-- ── user_activity ─────────────────────────────────────────────────────────────
-- RLS: SELECT/INSERT = own rows only
GRANT SELECT, INSERT ON public.user_activity TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_activity TO service_role;

-- ── proctoring_violations ─────────────────────────────────────────────────────
-- RLS: SELECT/INSERT = own rows only (teachers may read all via service_role)
GRANT SELECT, INSERT ON public.proctoring_violations TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.proctoring_violations TO service_role;

-- ── tests ─────────────────────────────────────────────────────────────────────
-- RLS: SELECT = anyone (anon may browse test listings; actual access via app login)
--      INSERT/UPDATE = teachers only (role check in RLS policy)
GRANT SELECT ON public.tests TO anon;
GRANT SELECT, INSERT, UPDATE ON public.tests TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.tests TO service_role;

-- ── test_questions ────────────────────────────────────────────────────────────
-- RLS: SELECT = authenticated (questions visible once inside a test session)
--      INSERT = teachers only (role check in RLS policy)
-- NOTE: Correct answers (answer_key) are stored here. The existing RLS policy
--       "Anyone can view test questions" exposes answer_key to all authenticated
--       users. If this is a concern, see schema_reviewed.sql which restricts this.
--       For now, grants mirror the existing RLS intent.
GRANT SELECT ON public.test_questions TO anon;
GRANT SELECT, INSERT ON public.test_questions TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.test_questions TO service_role;

-- ── test_sessions ─────────────────────────────────────────────────────────────
-- RLS: SELECT = own sessions or teacher view all
--      INSERT/UPDATE = students only (own sessions)
GRANT SELECT, INSERT, UPDATE ON public.test_sessions TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.test_sessions TO service_role;

-- ── test_submissions ──────────────────────────────────────────────────────────
-- RLS: SELECT = own submissions or teacher view all
--      INSERT/UPDATE = students only
GRANT SELECT, INSERT, UPDATE ON public.test_submissions TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.test_submissions TO service_role;

-- ── test_results ──────────────────────────────────────────────────────────────
-- RLS: SELECT = own results or teacher view all
--      INSERT = teachers or student API
--      UPDATE = students (own results)
GRANT SELECT, INSERT, UPDATE ON public.test_results TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.test_results TO service_role;

-- ── Sequences (needed for SERIAL / IDENTITY columns) ──────────────────────────
GRANT USAGE ON ALL SEQUENCES IN SCHEMA public TO authenticated, service_role;

-- ── Function execute grants (already in schema.sql, repeated for safety) ──────
GRANT EXECUTE ON FUNCTION public.delete_user_data(uuid) TO service_role;

-- =============================================================================
-- VERIFICATION QUERY
-- Run this after executing the grants to confirm they applied.
-- =============================================================================
-- SELECT grantee, table_name, privilege_type
-- FROM information_schema.role_table_grants
-- WHERE table_schema = 'public'
-- ORDER BY table_name, grantee, privilege_type;
