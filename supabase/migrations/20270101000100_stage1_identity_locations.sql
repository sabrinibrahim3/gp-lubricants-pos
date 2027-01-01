-- GP Lubricants POS — Stage 1 identity migration 01 (additive, CI/test only).
-- This migration MUST NOT be applied to existing source project fjlkhqjsxtobsajtsegc.
-- Historical admin/employee role values and shop_id remain valid in transition.
-- No existing posting functions modified. Follow-up migrations provide individual PIN.
--
-- Application access is only granted after Stage 1 authentication rollout.
ALTER TABLE public.profiles
  ADD COLUMN home_location text REFERENCES public.locations(id);

-- Preserve the current assignment without changing historical shop_id.
UPDATE public.profiles
SET home_location = shop_id
WHERE home_location IS NULL AND shop_id IS NOT NULL;

ALTER TABLE public.profiles DROP CONSTRAINT profiles_role_check;
ALTER TABLE public.profiles ADD CONSTRAINT profiles_role_check
  CHECK (role IN ('admin','employee','shop_staff','warehouse_staff','viewer'));

-- The earlier check requires a shop_id for non-admin roles.
-- New staff can instead have an authorized home_location; viewers require none.
ALTER TABLE public.profiles DROP CONSTRAINT profiles_check;
ALTER TABLE public.profiles ADD CONSTRAINT profiles_check
  CHECK (
    role IN ('admin','viewer')
    OR COALESCE(home_location,shop_id) IS NOT NULL
  );

CREATE TABLE public.user_locations (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  location_id text NOT NULL REFERENCES public.locations(id),
  can_post boolean NOT NULL DEFAULT false,
  PRIMARY KEY (user_id,location_id)
);

CREATE INDEX user_locations_location_id_idx
  ON public.user_locations(location_id);

ALTER TABLE public.user_locations ENABLE ROW LEVEL SECURITY;

-- Direct browser writes to identity/location rights are forbidden.
REVOKE ALL ON public.user_locations FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.user_locations TO authenticated;

CREATE POLICY user_locations_read_authorized
  ON public.user_locations FOR SELECT TO authenticated
  USING (
    user_id = (SELECT auth.uid())
    OR (SELECT private.pos_role()) = 'admin'
  );

-- This narrowly-scoped helper is deliberately not wired into legacy posting
-- functions in migration 01. Stage 1 follow-up migrations migrate those RPCs.
CREATE FUNCTION private.pos_can_post(p_location text)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = ''
AS $fn$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles AS p
    JOIN public.locations AS loc ON loc.id = p_location
    WHERE p.user_id = (SELECT auth.uid())
      AND p.active IS TRUE
      AND (
        p.role = 'admin'
        -- Transitional path ONLY for existing role-based Shop 1/2 sessions.
        OR (p.role = 'employee' AND p.shop_id = loc.id AND loc.kind = 'shop')
        OR (
          (p.role = 'shop_staff' AND loc.kind = 'shop'
           OR p.role = 'warehouse_staff' AND loc.kind = 'warehouse')
          AND EXISTS (
            SELECT 1 FROM public.user_locations AS ul
            WHERE ul.user_id = p.user_id
              AND ul.location_id = loc.id
              AND ul.can_post IS TRUE
          )
        )
      )
  );
$fn$;

REVOKE ALL ON FUNCTION private.pos_can_post(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.pos_can_post(text) TO authenticated;
