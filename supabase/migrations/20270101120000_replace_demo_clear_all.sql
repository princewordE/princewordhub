-- Replace demo_clear_all with a dependency-aware cleanup.
-- The existing Admin > Demo button continues calling this RPC.
CREATE OR REPLACE FUNCTION public.demo_clear_all()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $function$
DECLARE
  v_user_ids uuid[] := ARRAY[]::uuid[];
  v_galaxy_ids uuid[] := ARRAY[]::uuid[];
  v_product_ids uuid[] := ARRAY[]::uuid[];
  v_bonus_ids uuid[] := ARRAY[]::uuid[];
  v_deleted jsonb := '{}'::jsonb;
  v_count bigint := 0;
BEGIN
  -- Only an authenticated platform admin may run this destructive operation.
  IF auth.uid() IS NULL OR NOT EXISTS (
    SELECT 1
    FROM public.users
    WHERE id = auth.uid()
      AND role = 'admin'
  ) THEN
    RAISE EXCEPTION 'Admin access required to clear demo data';
  END IF;

  -- Demo users are identified by the explicit flag or the generated demo email.
  SELECT COALESCE(array_agg(id), ARRAY[]::uuid[])
    INTO v_user_ids
  FROM public.users
  WHERE is_demo IS TRUE
     OR email ~ '^demo_[^@]+@demo[.]princewordhub[.]test$';

  IF cardinality(v_user_ids) = 0 THEN
    RETURN jsonb_build_object('ok', true, 'deleted', '{}'::jsonb, 'message', 'No demo users found');
  END IF;

  -- Collect dependent demo-owned records before deleting anything.
  SELECT COALESCE(array_agg(id), ARRAY[]::uuid[])
    INTO v_galaxy_ids
  FROM public.galaxies
  WHERE root_user_id = ANY(v_user_ids)
     OR is_demo IS TRUE;

  SELECT COALESCE(array_agg(id), ARRAY[]::uuid[])
    INTO v_product_ids
  FROM public.products
  WHERE created_by = ANY(v_user_ids);

  SELECT COALESCE(array_agg(id), ARRAY[]::uuid[])
    INTO v_bonus_ids
  FROM public.bonuses
  WHERE created_by = ANY(v_user_ids);

  -- Remove sales that belong to demo sellers or demo-created products.
  DELETE FROM public.sales
  WHERE seller_id = ANY(v_user_ids)
     OR product_id = ANY(v_product_ids);
  GET DIAGNOSTICS v_count = ROW_COUNT;
  v_deleted := v_deleted || jsonb_build_object('sales', v_count);

  -- Remove claims belonging to demo users or demo-created bonuses.
  DELETE FROM public.bonus_claims
  WHERE user_id = ANY(v_user_ids)
     OR bonus_id = ANY(v_bonus_ids);
  GET DIAGNOSTICS v_count = ROW_COUNT;
  v_deleted := v_deleted || jsonb_build_object('bonus_claims', v_count);

  DELETE FROM public.bonuses
  WHERE id = ANY(v_bonus_ids);
  GET DIAGNOSTICS v_count = ROW_COUNT;
  v_deleted := v_deleted || jsonb_build_object('bonuses', v_count);

  DELETE FROM public.products
  WHERE id = ANY(v_product_ids);
  GET DIAGNOSTICS v_count = ROW_COUNT;
  v_deleted := v_deleted || jsonb_build_object('products', v_count);

  -- Remove Rush Hour references before deleting their galaxies.
  DELETE FROM public.rush_hour_log
  WHERE user_id = ANY(v_user_ids)
     OR galaxy_id = ANY(v_galaxy_ids)
     OR new_galaxy_id = ANY(v_galaxy_ids)
     OR is_demo IS TRUE;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  v_deleted := v_deleted || jsonb_build_object('rush_hour_log', v_count);

  DELETE FROM public.bonus_pool
  WHERE galaxy_id = ANY(v_galaxy_ids);
  GET DIAGNOSTICS v_count = ROW_COUNT;
  v_deleted := v_deleted || jsonb_build_object('bonus_pool', v_count);

  DELETE FROM public.matrix_members
  WHERE user_id = ANY(v_user_ids)
     OR parent_id = ANY(v_user_ids)
     OR earning_parent_id = ANY(v_user_ids)
     OR galaxy_id = ANY(v_galaxy_ids)
     OR is_demo IS TRUE;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  v_deleted := v_deleted || jsonb_build_object('matrix_members', v_count);

  DELETE FROM public.user_tiers
  WHERE user_id = ANY(v_user_ids)
     OR referred_by_user_id = ANY(v_user_ids)
     OR galaxy_id = ANY(v_galaxy_ids);
  GET DIAGNOSTICS v_count = ROW_COUNT;
  v_deleted := v_deleted || jsonb_build_object('user_tiers', v_count);

  DELETE FROM public.galaxies
  WHERE id = ANY(v_galaxy_ids);
  GET DIAGNOSTICS v_count = ROW_COUNT;
  v_deleted := v_deleted || jsonb_build_object('galaxies', v_count);

  -- Remove the demo users' own activity and financial records.
  DELETE FROM public.notifications WHERE user_id = ANY(v_user_ids);
  GET DIAGNOSTICS v_count = ROW_COUNT;
  v_deleted := v_deleted || jsonb_build_object('notifications', v_count);

  DELETE FROM public.payments WHERE user_id = ANY(v_user_ids);
  GET DIAGNOSTICS v_count = ROW_COUNT;
  v_deleted := v_deleted || jsonb_build_object('payments', v_count);

  DELETE FROM public.withdrawals WHERE user_id = ANY(v_user_ids);
  GET DIAGNOSTICS v_count = ROW_COUNT;
  v_deleted := v_deleted || jsonb_build_object('withdrawals', v_count);

  DELETE FROM public.wallet_ledger WHERE user_id = ANY(v_user_ids);
  GET DIAGNOSTICS v_count = ROW_COUNT;
  v_deleted := v_deleted || jsonb_build_object('wallet_ledger', v_count);

  DELETE FROM public.points_log WHERE user_id = ANY(v_user_ids);
  GET DIAGNOSTICS v_count = ROW_COUNT;
  v_deleted := v_deleted || jsonb_build_object('points_log', v_count);

  -- Keep records owned by non-demo users; remove only deleted-user attribution.
  UPDATE public.bonus_claims SET processed_by = NULL
  WHERE processed_by = ANY(v_user_ids);

  UPDATE public.payments SET reviewed_by = NULL
  WHERE reviewed_by = ANY(v_user_ids);

  UPDATE public.withdrawals SET processed_by = NULL
  WHERE processed_by = ANY(v_user_ids);

  UPDATE public.wallet_ledger SET created_by = NULL
  WHERE created_by = ANY(v_user_ids);

  UPDATE public.points_log SET created_by = NULL
  WHERE created_by = ANY(v_user_ids);

  UPDATE public.platform_ledger SET created_by = NULL
  WHERE created_by = ANY(v_user_ids);

  UPDATE public.sales SET confirmed_by = NULL
  WHERE confirmed_by = ANY(v_user_ids);

  UPDATE public.settings SET updated_by = NULL
  WHERE updated_by = ANY(v_user_ids);

  UPDATE public.users SET referred_by = NULL
  WHERE referred_by = ANY(v_user_ids)
    AND NOT (id = ANY(v_user_ids));

  -- Delete demo users last, after all known foreign-key references are handled.
  DELETE FROM public.users
  WHERE id = ANY(v_user_ids);
  GET DIAGNOSTICS v_count = ROW_COUNT;
  v_deleted := v_deleted || jsonb_build_object('users', v_count);

  -- Remove the matching Supabase Auth identities after their public profiles.
  DELETE FROM auth.users
  WHERE id = ANY(v_user_ids);
  GET DIAGNOSTICS v_count = ROW_COUNT;
  v_deleted := v_deleted || jsonb_build_object('auth_users', v_count);

  RETURN jsonb_build_object('ok', true, 'deleted', v_deleted);
END;
$function$;

REVOKE ALL ON FUNCTION public.demo_clear_all() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.demo_clear_all() TO authenticated;
