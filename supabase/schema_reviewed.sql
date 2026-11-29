-- ============================================================================
-- Career Guidance Platform - Reviewed & Hardened Database Schema
-- ============================================================================
-- Created from security review of: supabase/schema.sql
-- Target: Fresh (or existing) Supabase PostgreSQL project
--
-- IMPORTANT:
--   - Do NOT assume this is a drop-in zero-code-change replacement without
--     reviewing the "ASSUMPTIONS & UNRESOLVED SECURITY CONCERNS" block at the
--     bottom of this file.
--   - All DDL/DML statements are written to be idempotent so this script can
--     be executed safely on a fresh Supabase project.
-- ============================================================================

-- ============================================================================
-- 1. PROFILES TABLE & AUTH SIGNUP TRIGGER
-- ============================================================================

create table if not exists public.profiles (
  id uuid references auth.users(id) on delete cascade not null primary key,
  email text,
  full_name text,
  avatar_url text,
  phone text,
  location text,
  current_education text,
  onboarding_complete boolean default false,
  updated_at timestamp with time zone,
  role text not null default 'student' check (role in ('student', 'teacher')),
  college text,
  personal_email text,
  date_of_birth date,
  father_name text,
  mother_name text,
  father_email text,
  mother_email text,
  father_phone text,
  mother_phone text,
  faculty_advisor_name text,
  faculty_advisor_email text,
  tenth_marks text,
  twelfth_marks text
);

create index if not exists idx_profiles_role on public.profiles(role);
create index if not exists idx_profiles_faculty_advisor_email on public.profiles(faculty_advisor_email);

alter table public.profiles enable row level security;

-- Helper functions (SECURITY DEFINER with fixed search_path) to avoid RLS
-- self-recursion when policies on `profiles` or other tables check role/email.
create or replace function public.is_teacher()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role = 'teacher'
  );
$$;

create or replace function public.current_user_email()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select email
  from public.profiles
  where id = auth.uid();
$$;

revoke all on function public.is_teacher() from public;
grant execute on function public.is_teacher() to authenticated;

revoke all on function public.current_user_email() from public;
grant execute on function public.current_user_email() to authenticated;

-- Drop legacy overly-permissive policy if present
drop policy if exists "Public profiles are viewable by everyone." on public.profiles;
drop policy if exists "Users can view own profile." on public.profiles;
drop policy if exists "Teachers can view advised or tested students." on public.profiles;

-- 1a. Users can read ONLY their own full profile
create policy "Users can view own profile."
  on public.profiles for select
  using ( auth.uid() = id );

-- 1b. Teachers can read profiles of students who listed them as faculty_advisor_email
--     OR students who joined a test created by that teacher (supports teacher/page.tsx).
create policy "Teachers can view advised or tested students."
  on public.profiles for select
  using (
    public.is_teacher()
    and (
      (
        faculty_advisor_email is not null
        and lower(faculty_advisor_email) = lower(coalesce(public.current_user_email(), ''))
      )
      or exists (
        select 1
        from public.test_sessions s
        join public.tests t on t.id = s.test_id
        where s.student_id = profiles.id
          and t.creator_id = auth.uid()
      )
    )
  );

drop policy if exists "Users can insert their own profile." on public.profiles;
create policy "Users can insert their own profile."
  on public.profiles for insert
  with check (
    auth.uid() = id
    and role = 'student'
  );

drop policy if exists "Users can update own profile." on public.profiles;
create policy "Users can update own profile."
  on public.profiles for update
  using ( auth.uid() = id )
  with check ( auth.uid() = id );

-- Safe view for displaying teacher names to students (e.g. profile/page.tsx)
-- without exposing any private PII from `profiles`.
create or replace view public.teacher_public_profiles as
select id, full_name, avatar_url
from public.profiles
where role = 'teacher';

revoke all on public.teacher_public_profiles from public, anon;
grant select on public.teacher_public_profiles to authenticated;

-- Prevent client-side privilege escalation (e.g. student updating role -> 'teacher')
create or replace function public.prevent_profile_role_escalation()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.role is distinct from old.role then
    if coalesce(auth.role(), '') <> 'service_role' then
      raise exception 'Insufficient privileges to modify profile role';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_prevent_profile_role_escalation on public.profiles;
create trigger trg_prevent_profile_role_escalation
  before update on public.profiles
  for each row execute procedure public.prevent_profile_role_escalation();

-- Function to handle new user signup (always defaults role to 'student';
-- never trusts client-supplied raw_user_meta_data->>'role').
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, avatar_url, role)
  values (
    new.id,
    new.email,
    new.raw_user_meta_data->>'full_name',
    new.raw_user_meta_data->>'avatar_url',
    'student'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

revoke all on function public.handle_new_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();


-- ============================================================================
-- 2. CAREER SELECTIONS TABLE
-- ============================================================================

create table if not exists public.career_selections (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users(id) on delete cascade not null,
  career_name text not null,
  is_custom boolean default false,
  selected_at timestamp with time zone default timezone('utc'::text, now()) not null
);

create index if not exists idx_career_selections_user_id on public.career_selections(user_id);

alter table public.career_selections enable row level security;

drop policy if exists "Users can view their own career selections" on public.career_selections;
create policy "Users can view their own career selections"
  on public.career_selections for select
  using ( auth.uid() = user_id );

drop policy if exists "Users can insert their own career selections" on public.career_selections;
create policy "Users can insert their own career selections"
  on public.career_selections for insert
  with check ( auth.uid() = user_id );

drop policy if exists "Users can update their own career selections" on public.career_selections;
create policy "Users can update their own career selections"
  on public.career_selections for update
  using ( auth.uid() = user_id )
  with check ( auth.uid() = user_id );

drop policy if exists "Users can delete their own career selections" on public.career_selections;
create policy "Users can delete their own career selections"
  on public.career_selections for delete
  using ( auth.uid() = user_id );


-- ============================================================================
-- 3. USER ASSESSMENTS TABLE
-- ============================================================================

create table if not exists public.user_assessments (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users(id) on delete cascade not null,
  selected_career text not null,
  career_questions jsonb not null,
  logic_questions jsonb not null,
  total_score integer,
  career_score integer,
  logic_score integer,
  completed_at timestamp with time zone default timezone('utc'::text, now()) not null
);

create index if not exists idx_user_assessments_user_id on public.user_assessments(user_id);

alter table public.user_assessments enable row level security;

drop policy if exists "Users can view their own assessments" on public.user_assessments;
create policy "Users can view their own assessments"
  on public.user_assessments for select
  using ( auth.uid() = user_id );

drop policy if exists "Users can insert their own assessments" on public.user_assessments;
create policy "Users can insert their own assessments"
  on public.user_assessments for insert
  with check ( auth.uid() = user_id );

drop policy if exists "Users can delete their own assessments" on public.user_assessments;
create policy "Users can delete their own assessments"
  on public.user_assessments for delete
  using ( auth.uid() = user_id );


-- ============================================================================
-- 4. SKILLS GAP ANALYSIS TABLE
-- ============================================================================

create table if not exists public.skills_gap_analysis (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users(id) on delete cascade not null,
  assessment_id uuid references public.user_assessments(id) on delete set null,
  target_career text not null,
  readiness_score integer,
  gap_analysis text,
  strengths jsonb,
  weaknesses jsonb,
  roadmap jsonb,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

create index if not exists idx_skills_gap_analysis_user_id on public.skills_gap_analysis(user_id);

alter table public.skills_gap_analysis enable row level security;

drop policy if exists "Users can view their own analysis" on public.skills_gap_analysis;
create policy "Users can view their own analysis"
  on public.skills_gap_analysis for select
  using ( auth.uid() = user_id );

drop policy if exists "Users can insert their own analysis" on public.skills_gap_analysis;
create policy "Users can insert their own analysis"
  on public.skills_gap_analysis for insert
  with check ( auth.uid() = user_id );

drop policy if exists "Users can delete their own analysis" on public.skills_gap_analysis;
create policy "Users can delete their own analysis"
  on public.skills_gap_analysis for delete
  using ( auth.uid() = user_id );


-- ============================================================================
-- 5. CODING CHALLENGES TABLE
-- ============================================================================

create table if not exists public.coding_challenges (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users(id) on delete cascade,
  title text not null,
  description text not null,
  difficulty text not null check (difficulty in ('easy', 'medium', 'hard')),
  category text not null,
  starter_code jsonb,
  test_cases jsonb,
  is_recommended boolean default false,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

create index if not exists idx_coding_challenges_user_id on public.coding_challenges(user_id);

alter table public.coding_challenges enable row level security;

drop policy if exists "Users can view their own or public challenges" on public.coding_challenges;
create policy "Users can view their own or public challenges"
  on public.coding_challenges for select
  using ( auth.uid() = user_id or user_id is null );

drop policy if exists "Authenticated users can create their own challenges" on public.coding_challenges;
create policy "Authenticated users can create their own challenges"
  on public.coding_challenges for insert
  with check ( auth.uid() = user_id and user_id is not null );

drop policy if exists "Users can update their own challenges" on public.coding_challenges;
create policy "Users can update their own challenges"
  on public.coding_challenges for update
  using ( auth.uid() = user_id )
  with check ( auth.uid() = user_id );

drop policy if exists "Users can delete their own challenges" on public.coding_challenges;
create policy "Users can delete their own challenges"
  on public.coding_challenges for delete
  using ( auth.uid() = user_id );


-- ============================================================================
-- 6. CODING SUBMISSIONS TABLE
-- ============================================================================

create table if not exists public.coding_submissions (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users(id) on delete cascade not null,
  challenge_id uuid references public.coding_challenges(id) on delete cascade not null,
  code text not null,
  language text not null,
  status text not null check (status in ('pending', 'running', 'passed', 'failed', 'error')),
  test_results jsonb,
  execution_time numeric,
  memory_used numeric,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

create index if not exists idx_coding_submissions_user_id on public.coding_submissions(user_id);
create index if not exists idx_coding_submissions_challenge_id on public.coding_submissions(challenge_id);

alter table public.coding_submissions enable row level security;

drop policy if exists "Users can view their own submissions" on public.coding_submissions;
create policy "Users can view their own submissions"
  on public.coding_submissions for select
  using ( auth.uid() = user_id );

drop policy if exists "Users can insert their own submissions" on public.coding_submissions;
create policy "Users can insert their own submissions"
  on public.coding_submissions for insert
  with check ( auth.uid() = user_id );

drop policy if exists "Users can delete their own submissions" on public.coding_submissions;
create policy "Users can delete their own submissions"
  on public.coding_submissions for delete
  using ( auth.uid() = user_id );


-- ============================================================================
-- 7. RESUME ANALYSES TABLE
-- ============================================================================

create table if not exists public.resume_analyses (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users(id) on delete cascade not null,
  file_name text not null,
  file_url text,
  analysis_result jsonb not null,
  ats_score integer,
  suggestions jsonb,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

create index if not exists idx_resume_analyses_user_id on public.resume_analyses(user_id);

alter table public.resume_analyses enable row level security;

drop policy if exists "Users can view their own resume analyses" on public.resume_analyses;
create policy "Users can view their own resume analyses"
  on public.resume_analyses for select
  using ( auth.uid() = user_id );

drop policy if exists "Users can insert their own resume analyses" on public.resume_analyses;
create policy "Users can insert their own resume analyses"
  on public.resume_analyses for insert
  with check ( auth.uid() = user_id );

drop policy if exists "Users can delete their own resume analyses" on public.resume_analyses;
create policy "Users can delete their own resume analyses"
  on public.resume_analyses for delete
  using ( auth.uid() = user_id );


-- ============================================================================
-- 8. CHAT HISTORY TABLE
-- ============================================================================

create table if not exists public.chat_history (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users(id) on delete cascade not null,
  messages jsonb not null,
  context jsonb,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

create index if not exists idx_chat_history_user_id on public.chat_history(user_id);

alter table public.chat_history enable row level security;

drop policy if exists "Users can view their own chat history" on public.chat_history;
create policy "Users can view their own chat history"
  on public.chat_history for select
  using ( auth.uid() = user_id );

drop policy if exists "Users can insert their own chat history" on public.chat_history;
create policy "Users can insert their own chat history"
  on public.chat_history for insert
  with check ( auth.uid() = user_id );

drop policy if exists "Users can update their own chat history" on public.chat_history;
create policy "Users can update their own chat history"
  on public.chat_history for update
  using ( auth.uid() = user_id )
  with check ( auth.uid() = user_id );

drop policy if exists "Users can delete their own chat history" on public.chat_history;
create policy "Users can delete their own chat history"
  on public.chat_history for delete
  using ( auth.uid() = user_id );


-- ============================================================================
-- 9. USER ACTIVITY TABLE (Streak Tracking)
-- ============================================================================

create table if not exists public.user_activity (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users(id) on delete cascade not null,
  activity_date date not null default current_date,
  activity_type text default 'login',
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  unique(user_id, activity_date)
);

create index if not exists idx_user_activity_user_id on public.user_activity(user_id);

alter table public.user_activity enable row level security;

drop policy if exists "Users can view their own activity" on public.user_activity;
create policy "Users can view their own activity"
  on public.user_activity for select
  using ( auth.uid() = user_id );

drop policy if exists "Users can insert their own activity" on public.user_activity;
create policy "Users can insert their own activity"
  on public.user_activity for insert
  with check ( auth.uid() = user_id );

drop policy if exists "Users can update their own activity" on public.user_activity;
create policy "Users can update their own activity"
  on public.user_activity for update
  using ( auth.uid() = user_id )
  with check ( auth.uid() = user_id );


-- ============================================================================
-- 10. PROCTORING VIOLATIONS TABLE
-- ============================================================================

create table if not exists public.proctoring_violations (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users(id) on delete cascade not null,
  assessment_type text not null,
  violation_reason text not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

create index if not exists idx_proctoring_violations_user_id on public.proctoring_violations(user_id);

alter table public.proctoring_violations enable row level security;

drop policy if exists "Users can view their own violations" on public.proctoring_violations;
create policy "Users can view their own violations"
  on public.proctoring_violations for select
  using ( auth.uid() = user_id );

drop policy if exists "Users can insert their own violations" on public.proctoring_violations;
create policy "Users can insert their own violations"
  on public.proctoring_violations for insert
  with check ( auth.uid() = user_id );

-- No UPDATE or DELETE policies for students: proctoring logs are append-only.


-- ============================================================================
-- 11. TESTS TABLE
-- ============================================================================

create table if not exists public.tests (
  id uuid default gen_random_uuid() primary key,
  creator_id uuid references auth.users(id) on delete cascade not null,
  code text not null unique,
  status text not null default 'created' check (status in ('created', 'started', 'completed')),
  generation_type text not null check (generation_type in ('custom', 'ai_generated')),
  configuration jsonb,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

create index if not exists idx_tests_creator_id on public.tests(creator_id);
create index if not exists idx_tests_code on public.tests(code);

alter table public.tests enable row level security;

drop policy if exists "Anyone can view tests" on public.tests;
drop policy if exists "Authenticated users can view tests" on public.tests;
create policy "Authenticated users can view tests"
  on public.tests for select
  using ( auth.role() = 'authenticated' );

drop policy if exists "Teachers can insert tests" on public.tests;
create policy "Teachers can insert tests"
  on public.tests for insert
  with check (
    creator_id = auth.uid()
    and public.is_teacher()
  );

drop policy if exists "Teachers can update their own tests" on public.tests;
create policy "Teachers can update their own tests"
  on public.tests for update
  using ( creator_id = auth.uid() )
  with check ( creator_id = auth.uid() );

drop policy if exists "Teachers can delete their own tests" on public.tests;
create policy "Teachers can delete their own tests"
  on public.tests for delete
  using ( creator_id = auth.uid() );


-- ============================================================================
-- 12. TEST QUESTIONS TABLE (Answer Keys Protected)
-- ============================================================================

create table if not exists public.test_questions (
  id uuid default gen_random_uuid() primary key,
  test_id uuid references public.tests(id) on delete cascade not null,
  type text not null check (type in ('mcq', 'fill_in_blank', 'coding')),
  content jsonb not null,
  answer jsonb,
  test_cases jsonb,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

create index if not exists idx_test_questions_test_id on public.test_questions(test_id);

alter table public.test_questions enable row level security;

-- Column-level protection: `anon` and `authenticated` CANNOT read `answer`.
-- Students in `/test/[code]/session` and teachers in `/teacher` only select
-- (id, test_id, type, content, test_cases). Authorized evaluation must read
-- `answer` server-side using `service_role`.
revoke select on public.test_questions from public, anon, authenticated;
grant select (id, test_id, type, content, test_cases, created_at)
  on public.test_questions to authenticated;
grant select on public.test_questions to service_role;

drop policy if exists "Anyone can view test questions" on public.test_questions;
drop policy if exists "Creators and active test students can view test questions" on public.test_questions;
create policy "Creators and active test students can view test questions"
  on public.test_questions for select
  using (
    -- Test creator can always view questions for their own test
    exists (
      select 1 from public.tests t
      where t.id = test_questions.test_id
        and t.creator_id = auth.uid()
    )
    -- Students can view questions ONLY if they have a session AND the test has started
    or exists (
      select 1
      from public.test_sessions s
      join public.tests t on t.id = s.test_id
      where s.test_id = test_questions.test_id
        and s.student_id = auth.uid()
        and t.status in ('started', 'completed')
    )
  );

drop policy if exists "Teachers can insert test questions" on public.test_questions;
create policy "Teachers can insert test questions"
  on public.test_questions for insert
  with check (
    public.is_teacher()
    and exists (
      select 1 from public.tests t
      where t.id = test_questions.test_id
        and t.creator_id = auth.uid()
    )
  );

drop policy if exists "Teachers can update their own test questions" on public.test_questions;
create policy "Teachers can update their own test questions"
  on public.test_questions for update
  using (
    exists (
      select 1 from public.tests t
      where t.id = test_questions.test_id
        and t.creator_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.tests t
      where t.id = test_questions.test_id
        and t.creator_id = auth.uid()
    )
  );

drop policy if exists "Teachers can delete their own test questions" on public.test_questions;
create policy "Teachers can delete their own test questions"
  on public.test_questions for delete
  using (
    exists (
      select 1 from public.tests t
      where t.id = test_questions.test_id
        and t.creator_id = auth.uid()
    )
  );


-- ============================================================================
-- 13. TEST SESSIONS TABLE
-- ============================================================================

create table if not exists public.test_sessions (
  id uuid default gen_random_uuid() primary key,
  test_id uuid references public.tests(id) on delete cascade not null,
  student_id uuid references auth.users(id) on delete cascade not null,
  status text not null default 'joined' check (status in ('joined', 'in_progress', 'completed')),
  joined_at timestamp with time zone default timezone('utc'::text, now()) not null,
  completed_at timestamp with time zone,
  unique(test_id, student_id)
);

create index if not exists idx_test_sessions_test_id on public.test_sessions(test_id);
create index if not exists idx_test_sessions_student_id on public.test_sessions(student_id);

alter table public.test_sessions enable row level security;

drop policy if exists "Users can view their own sessions or teachers can view all" on public.test_sessions;
create policy "Users can view their own sessions or teachers can view all"
  on public.test_sessions for select
  using (
    auth.uid() = student_id
    or exists (
      select 1 from public.tests
      where creator_id = auth.uid() and id = test_id
    )
  );

drop policy if exists "Students can insert their own sessions" on public.test_sessions;
create policy "Students can insert their own sessions"
  on public.test_sessions for insert
  with check ( auth.uid() = student_id );

drop policy if exists "Students can update their own sessions" on public.test_sessions;
create policy "Students can update their own sessions"
  on public.test_sessions for update
  using ( auth.uid() = student_id )
  with check ( auth.uid() = student_id );

drop policy if exists "Teachers can delete sessions for their own tests" on public.test_sessions;
create policy "Teachers can delete sessions for their own tests"
  on public.test_sessions for delete
  using (
    exists (
      select 1 from public.tests
      where creator_id = auth.uid() and id = test_id
    )
  );


-- ============================================================================
-- 14. TEST SUBMISSIONS TABLE
-- ============================================================================

create table if not exists public.test_submissions (
  id uuid default gen_random_uuid() primary key,
  session_id uuid references public.test_sessions(id) on delete cascade not null,
  question_id uuid references public.test_questions(id) on delete cascade not null,
  student_answer jsonb,
  code_submission text,
  is_correct boolean,
  score integer,
  ai_evaluation jsonb,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  unique(session_id, question_id)
);

create index if not exists idx_test_submissions_session_id on public.test_submissions(session_id);

alter table public.test_submissions enable row level security;

drop policy if exists "Students can view their own submissions or teachers can view all" on public.test_submissions;
create policy "Students can view their own submissions or teachers can view all"
  on public.test_submissions for select
  using (
    exists (
      select 1 from public.test_sessions
      where id = session_id and student_id = auth.uid()
    )
    or exists (
      select 1
      from public.test_sessions s
      join public.tests t on s.test_id = t.id
      where s.id = session_id and t.creator_id = auth.uid()
    )
  );

drop policy if exists "Students can insert their own submissions" on public.test_submissions;
create policy "Students can insert their own submissions"
  on public.test_submissions for insert
  with check (
    is_correct is null
    and score is null
    and ai_evaluation is null
    and exists (
      select 1 from public.test_sessions
      where id = session_id
        and student_id = auth.uid()
        and status in ('joined', 'in_progress')
    )
  );

drop policy if exists "Students can update their own submissions" on public.test_submissions;
create policy "Students can update their own submissions"
  on public.test_submissions for update
  using (
    exists (
      select 1 from public.test_sessions
      where id = session_id
        and student_id = auth.uid()
        and status in ('joined', 'in_progress')
    )
  )
  with check (
    exists (
      select 1 from public.test_sessions
      where id = session_id
        and student_id = auth.uid()
        and status in ('joined', 'in_progress')
    )
  );

-- Prevent students from forging evaluation fields (`is_correct`, `score`, `ai_evaluation`)
create or replace function public.protect_submission_grading_fields()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    if (new.is_correct is distinct from old.is_correct)
       or (new.score is distinct from old.score)
       or (new.ai_evaluation is distinct from old.ai_evaluation) then
      raise exception 'Only authorized evaluation service may modify grading fields';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_protect_submission_grading_fields on public.test_submissions;
create trigger trg_protect_submission_grading_fields
  before update on public.test_submissions
  for each row execute procedure public.protect_submission_grading_fields();

drop policy if exists "Teachers can delete submissions for their own tests" on public.test_submissions;
create policy "Teachers can delete submissions for their own tests"
  on public.test_submissions for delete
  using (
    exists (
      select 1
      from public.test_sessions s
      join public.tests t on s.test_id = t.id
      where s.id = session_id and t.creator_id = auth.uid()
    )
  );


-- ============================================================================
-- 15. TEST RESULTS TABLE
-- ============================================================================

create table if not exists public.test_results (
  id uuid default gen_random_uuid() primary key,
  test_id uuid references public.tests(id) on delete cascade not null,
  student_id uuid references auth.users(id) on delete cascade not null,
  total_score integer,
  coding_category text check (coding_category in ('no_code', 'low_code', 'high_code')),
  detailed_report jsonb,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  unique(test_id, student_id)
);

create index if not exists idx_test_results_test_id on public.test_results(test_id);
create index if not exists idx_test_results_student_id on public.test_results(student_id);

alter table public.test_results enable row level security;

drop policy if exists "Users can view their own results or teachers can view all" on public.test_results;
create policy "Users can view their own results or teachers can view all"
  on public.test_results for select
  using (
    auth.uid() = student_id
    or exists (
      select 1 from public.tests
      where creator_id = auth.uid() and id = test_id
    )
  );

-- Removed student INSERT / UPDATE policies so students cannot self-assign scores.
-- Server-side evaluation must use `service_role` (which bypasses RLS).
drop policy if exists "Students can insert their own results via api" on public.test_results;
drop policy if exists "Students can update their own results" on public.test_results;

drop policy if exists "Teachers can insert results" on public.test_results;
create policy "Teachers can insert results"
  on public.test_results for insert
  with check (
    exists (
      select 1 from public.tests
      where creator_id = auth.uid() and id = test_id
    )
  );

drop policy if exists "Teachers can update results for their own tests" on public.test_results;
create policy "Teachers can update results for their own tests"
  on public.test_results for update
  using (
    exists (
      select 1 from public.tests
      where creator_id = auth.uid() and id = test_id
    )
  )
  with check (
    exists (
      select 1 from public.tests
      where creator_id = auth.uid() and id = test_id
    )
  );

drop policy if exists "Teachers can delete results for their own tests" on public.test_results;
create policy "Teachers can delete results for their own tests"
  on public.test_results for delete
  using (
    exists (
      select 1 from public.tests
      where creator_id = auth.uid() and id = test_id
    )
  );


-- ============================================================================
-- 16. ACCOUNT DELETION (Backs /privacy & POST /api/account/delete)
-- ============================================================================

create or replace function public.cleanup_user_rows_data(target uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Submissions pointing at challenges owned by the user (incl. other users')
  delete from public.coding_submissions
   where challenge_id in (select id from public.coding_challenges where user_id = target);

  delete from public.coding_submissions where user_id = target;
  delete from public.coding_challenges  where user_id = target;
  delete from public.test_sessions      where student_id = target;
  delete from public.test_results       where student_id = target;
  -- Also remove tests created by a teacher account (cascades questions/sessions/results)
  delete from public.tests              where creator_id = target;
end;
$$;

create or replace function public.cleanup_user_rows()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.cleanup_user_rows_data(old.id);
  return old;
end;
$$;

create or replace function public.delete_user_data(target uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.cleanup_user_rows_data(target);
  delete from auth.users where id = target;
end;
$$;

-- CRITICAL FIX: Lock down ALL THREE deletion/cleanup functions to service_role only.
-- (Original schema.sql forgot to revoke cleanup_user_rows_data and cleanup_user_rows!)
revoke all on function public.cleanup_user_rows_data(uuid) from public, anon, authenticated;
grant execute on function public.cleanup_user_rows_data(uuid) to service_role;

revoke all on function public.cleanup_user_rows() from public, anon, authenticated;

revoke all on function public.delete_user_data(uuid) from public, anon, authenticated;
grant execute on function public.delete_user_data(uuid) to service_role;

drop trigger if exists on_auth_user_delete on auth.users;
create trigger on_auth_user_delete
  before delete on auth.users
  for each row execute procedure public.cleanup_user_rows();


-- ============================================================================
-- 17. STORAGE: AVATARS BUCKET
-- ============================================================================
-- Files are stored at: avatars/<auth-user-id>/<filename> (matches profile/page.tsx)

insert into storage.buckets (id, name, public)
values ('avatars', 'avatars', true)
on conflict (id) do nothing;

drop policy if exists "Avatar public read" on storage.objects;
create policy "Avatar public read"
  on storage.objects for select
  using ( bucket_id = 'avatars' );

drop policy if exists "Avatar own-folder write" on storage.objects;
create policy "Avatar own-folder write"
  on storage.objects for insert
  with check (
    bucket_id = 'avatars'
    and auth.role() = 'authenticated'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Avatar own-folder update" on storage.objects;
create policy "Avatar own-folder update"
  on storage.objects for update
  using (
    bucket_id = 'avatars'
    and auth.role() = 'authenticated'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'avatars'
    and auth.role() = 'authenticated'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Avatar own-folder delete" on storage.objects;
create policy "Avatar own-folder delete"
  on storage.objects for delete
  using (
    bucket_id = 'avatars'
    and auth.role() = 'authenticated'
    and (storage.foldername(name))[1] = auth.uid()::text
  );


-- ============================================================================
-- 18. DEMO SEED DATA (Idempotent)
-- ============================================================================

insert into public.coding_challenges (user_id, title, description, difficulty, category, starter_code, test_cases)
select * from (values
  (null::uuid, 'Two Sum', 'Given an array of integers, return indices of the two numbers that add up to a target.', 'easy', 'arrays',
   '{"python": "def two_sum(nums, target):\n    # your code here\n    pass\n", "javascript": "function twoSum(nums, target) {\n  // your code here\n}\n"}'::jsonb,
   '[{"input": "[2,7,11,15], 9", "expected": "[0,1]"}, {"input": "[3,2,4], 6", "expected": "[1,2]"}]'::jsonb),
  (null::uuid, 'Reverse String', 'Reverse the given string without using built-in reverse functions.', 'easy', 'strings',
   '{"python": "def reverse_string(s: str) -> str:\n    # your code here\n    pass\n", "javascript": "function reverseString(s) {\n  // your code here\n}\n"}'::jsonb,
   '[{"input": "hello", "expected": "olleh"}, {"input": "CareerPath", "expected": "htapreeraC"}]'::jsonb),
  (null::uuid, 'FizzBuzz', 'Print numbers 1 to n, replacing multiples of 3 with Fizz, 5 with Buzz, and both with FizzBuzz.', 'easy', 'loops',
   '{"python": "def fizz_buzz(n: int) -> list:\n    # your code here\n    pass\n", "javascript": "function fizzBuzz(n) {\n  // your code here\n}\n"}'::jsonb,
   '[{"input": "5", "expected": "[1,2,Fizz,4,Buzz]"}, {"input": "15", "expected": "[1,2,Fizz,4,Buzz,Fizz,7,8,Fizz,Buzz,11,Fizz,13,14,FizzBuzz]"}]'::jsonb)
) as seed(user_id, title, description, difficulty, category, starter_code, test_cases)
where not exists (select 1 from public.coding_challenges where title = 'Two Sum');


-- ============================================================================
-- 19. ASSUMPTIONS & UNRESOLVED SECURITY CONCERNS (APP-LAYER FOLLOW-UPS)
-- ============================================================================
-- Because this review was SQL-only (application code was NOT modified):
--
-- 1. POST /api/exams/evaluate (src/app/api/exams/evaluate/route.ts):
--    Currently uses the user-scoped `createClient()` (student JWT) to:
--      (a) read `test_questions.answer`
--      (b) update `test_submissions.is_correct` and `score`
--      (c) upsert `test_results`
--    Under this hardened schema, those 3 operations require `service_role`
--    (`createAdminClient()`), after verifying `auth.uid() = sessionData.student_id`
--    (or teacher ownership) in the route handler.
--
-- 2. Teacher Role Assignment (src/app/auth/callback/route.ts &
--    src/app/api/force-teacher/route.ts):
--    Both currently update `profiles.role = 'teacher'` using the user-scoped
--    client. With `trg_prevent_profile_role_escalation`, those calls will be
--    rejected unless updated to use `service_role` (`createAdminClient()`)
--    alongside proper teacher allowlist / authorization checks.
--    Note: `/api/force-teacher` itself should be removed or gated in production.
--
-- 3. Teacher Names on Student Profile (src/app/profile/page.tsx:311):
--    Currently queries `profiles.select('id, full_name').in('id', creatorIds)`.
--    With `profiles` restricted to own + teacher's students, students will no
--    longer see teacher names via `profiles` directly. Update `profile/page.tsx`
--    to query `public.teacher_public_profiles` instead.
--
-- 4. `tests` Visibility:
--    `tests` SELECT is restricted to `auth.role() = 'authenticated'` so students
--    can look up a test by `code` on `/test` before joining. This still allows
--    any authenticated user to list test metadata (`configuration`, `code`).
--    For stricter isolation, replace direct `tests` SELECT with a lookup RPC
--    by exact `code`.
--
-- 5. `avatars` Bucket Listing:
--    `Avatar public read` allows `SELECT` on `storage.objects` where
--    `bucket_id = 'avatars'`, which permits listing object names across users
--    via the Storage API even though the bucket is already public. If listing
--    other users' avatar filenames is undesirable, restrict `SELECT` to
--    `(storage.foldername(name))[1] = auth.uid()::text` (public URLs still work
--    when `public = true`).
--
-- 6. `test_results.score_breakdown` Column Mismatch (App Note):
--    `src/app/teacher/page.tsx:242` selects `score_breakdown`, which is not in
--    `schema.sql` (schema defines `detailed_report`). Left untouched to match
--    existing schema.sql structure.
-- ============================================================================
