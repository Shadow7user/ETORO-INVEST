-- ============================================================================
-- Product Catalogue & Portfolio Showcase — Public Review Hardening Script
-- Idempotent Supabase SQL script for schema, profile sync trigger, grants,
-- and Row-Level Security (RLS) alignment.
-- ============================================================================

BEGIN;

-- 1. Ensure required tables & columns exist
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text,
  user_role text NOT NULL DEFAULT 'investor',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS email text,
  ADD COLUMN IF NOT EXISTS user_role text NOT NULL DEFAULT 'investor',
  ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now(),
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

CREATE TABLE IF NOT EXISTS public.investments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  plan_name text NOT NULL,
  amount_invested numeric NOT NULL DEFAULT 0 CHECK (amount_invested >= 0),
  expected_roi numeric NOT NULL DEFAULT 0 CHECK (expected_roi >= 0),
  status text NOT NULL DEFAULT 'Active' CHECK (status IN ('Active', 'Pending', 'Completed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.investments
  ADD COLUMN IF NOT EXISTS user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS plan_name text,
  ADD COLUMN IF NOT EXISTS amount_invested numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS expected_roi numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'Active',
  ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now(),
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

CREATE INDEX IF NOT EXISTS investments_user_id_idx
  ON public.investments (user_id);

-- 2. Recursion-free admin check helper
-- Permits designated showcase admin emails and JWT user_role = 'admin'
-- (either top-level custom JWT claim or app_metadata.user_role).
CREATE OR REPLACE FUNCTION public.is_showcase_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT (
    lower(coalesce(auth.jwt() ->> 'email', '')) IN (
      'morontomornica7@gmail.com',
      'morontomornica11@proton.me'
    )
    OR coalesce(auth.jwt() ->> 'user_role', '') = 'admin'
    OR coalesce(auth.jwt() -> 'app_metadata' ->> 'user_role', '') = 'admin'
  );
$$;

REVOKE ALL ON FUNCTION public.is_showcase_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_showcase_admin() TO authenticated;

-- 3. Auth-to-profiles synchronization trigger & backfill
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, user_role)
  VALUES (
    NEW.id,
    NEW.email,
    CASE
      WHEN lower(coalesce(NEW.email, '')) IN (
        'morontomornica7@gmail.com',
        'morontomornica11@proton.me'
      )
      OR coalesce(NEW.raw_app_meta_data ->> 'user_role', '') = 'admin'
      THEN 'admin'
      ELSE 'investor'
    END
  )
  ON CONFLICT (id) DO UPDATE
  SET email = EXCLUDED.email,
      user_role = CASE
        WHEN lower(coalesce(EXCLUDED.email, '')) IN (
          'morontomornica7@gmail.com',
          'morontomornica11@proton.me'
        )
        THEN 'admin'
        ELSE public.profiles.user_role
      END,
      updated_at = now();

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- Idempotent backfill for existing auth.users rows
INSERT INTO public.profiles (id, email, user_role)
SELECT
  u.id,
  u.email,
  CASE
    WHEN lower(coalesce(u.email, '')) IN (
      'morontomornica7@gmail.com',
      'morontomornica11@proton.me'
    )
    OR coalesce(u.raw_app_meta_data ->> 'user_role', '') = 'admin'
    THEN 'admin'
    ELSE 'investor'
  END
FROM auth.users AS u
ON CONFLICT (id) DO UPDATE
SET email = EXCLUDED.email,
    user_role = CASE
      WHEN lower(coalesce(EXCLUDED.email, '')) IN (
        'morontomornica7@gmail.com',
        'morontomornica11@proton.me'
      )
      THEN 'admin'
      ELSE public.profiles.user_role
    END,
    updated_at = now();

-- 4. Least-privilege table grants (strictly gated by RLS)
REVOKE ALL ON public.profiles FROM anon, PUBLIC;
REVOKE ALL ON public.investments FROM anon, PUBLIC;

GRANT USAGE ON SCHEMA public TO authenticated;
GRANT SELECT ON public.profiles TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.investments TO authenticated;

-- 5. Enable Row-Level Security and rebuild policies cleanly
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.investments ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE
  pol record;
BEGIN
  FOR pol IN
    SELECT schemaname, tablename, policyname
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename IN ('profiles', 'investments')
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I.%I', pol.policyname, pol.schemaname, pol.tablename);
  END LOOP;
END;
$$;

-- Profiles: regular users read only their own profile; showcase admins read all profiles
CREATE POLICY profiles_select_own_or_admin
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING (
    auth.uid() = id
    OR public.is_showcase_admin()
  );

-- Investments: regular users isolated to auth.uid() = user_id; showcase admins manage all rows
CREATE POLICY investments_select_own_or_admin
  ON public.investments
  FOR SELECT
  TO authenticated
  USING (
    auth.uid() = user_id
    OR public.is_showcase_admin()
  );

CREATE POLICY investments_insert_own_or_admin
  ON public.investments
  FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = user_id
    OR public.is_showcase_admin()
  );

CREATE POLICY investments_update_own_or_admin
  ON public.investments
  FOR UPDATE
  TO authenticated
  USING (
    auth.uid() = user_id
    OR public.is_showcase_admin()
  )
  WITH CHECK (
    auth.uid() = user_id
    OR public.is_showcase_admin()
  );

CREATE POLICY investments_delete_own_or_admin
  ON public.investments
  FOR DELETE
  TO authenticated
  USING (
    auth.uid() = user_id
    OR public.is_showcase_admin()
  );

COMMIT;
