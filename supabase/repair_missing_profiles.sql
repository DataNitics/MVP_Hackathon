-- =============================================================================
-- CareerPath: Repair missing profile rows for existing users
-- =============================================================================
-- WHO NEEDS THIS
--   Users who signed up BEFORE schema.sql was applied will have auth.users rows
--   but no corresponding public.profiles rows (the trigger didn't exist yet).
--   Without a profile row, UPDATE operations match 0 rows and silently fail.
--
-- HOW TO RUN
--   SQL Editor → New Query → paste entire file → RUN
--   "Success. X rows returned" means X profile rows were created.
--
-- SAFE TO RUN MULTIPLE TIMES
--   Uses INSERT ... ON CONFLICT DO NOTHING — will never overwrite existing data.
-- =============================================================================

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

-- Verify: show all users and whether their profile exists
SELECT
    u.id,
    u.email,
    u.created_at,
    CASE WHEN p.id IS NOT NULL THEN 'EXISTS' ELSE 'MISSING' END AS profile_status,
    p.full_name,
    p.role
FROM auth.users u
LEFT JOIN public.profiles p ON p.id = u.id
ORDER BY u.created_at;
