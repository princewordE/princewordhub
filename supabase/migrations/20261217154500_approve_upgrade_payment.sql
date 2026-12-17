CREATE OR REPLACE FUNCTION public.approve_upgrade_payment(
  p_payment_id uuid,
  p_admin_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_user_id uuid;
  v_target_tier text;
  v_amount numeric;
  v_status text;
  v_payment_method text;
  v_current_tier text;
  v_admin_role text;
  v_tier_amounts jsonb;
  v_current_amount numeric;
  v_target_amount numeric;
BEGIN
  IF auth.uid() IS NULL OR auth.uid() IS DISTINCT FROM p_admin_id THEN
    RAISE EXCEPTION 'Admin authentication required'
      USING ERRCODE = '42501';
  END IF;

  SELECT role INTO v_admin_role
  FROM public.users
  WHERE id = auth.uid();

  IF v_admin_role IS DISTINCT FROM 'admin' THEN
    RAISE EXCEPTION 'Admin access only'
      USING ERRCODE = '42501';
  END IF;

  SELECT user_id, tier, amount, status, payment_method
  INTO v_user_id, v_target_tier, v_amount, v_status, v_payment_method
  FROM public.payments
  WHERE id = p_payment_id
  FOR UPDATE;

  IF NOT FOUND OR v_user_id IS NULL THEN
    RETURN jsonb_build_object('status', 'not_found');
  END IF;

  IF v_status IS DISTINCT FROM 'pending' THEN
    RETURN jsonb_build_object('status', 'already_processed');
  END IF;

  IF v_payment_method IS DISTINCT FROM 'upgrade' THEN
    RAISE EXCEPTION 'Payment is not a tier upgrade'
      USING ERRCODE = '22023';
  END IF;

  IF v_target_tier NOT IN ('starter', 'silver', 'gold') THEN
    RAISE EXCEPTION 'Invalid target tier'
      USING ERRCODE = '22023';
  END IF;

  SELECT tier INTO v_current_tier
  FROM public.users
  WHERE id = v_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('status', 'user_not_found');
  END IF;

  SELECT value::jsonb INTO v_tier_amounts
  FROM public.settings
  WHERE key = 'tier_amounts';

  v_current_amount := NULLIF(v_tier_amounts ->> v_current_tier, '')::numeric;
  v_target_amount := NULLIF(v_tier_amounts ->> v_target_tier, '')::numeric;

  IF v_amount IS NULL OR v_amount <= 0
     OR v_current_amount IS NULL OR v_target_amount IS NULL
     OR v_target_amount <= v_current_amount
     OR round(v_amount, 2) <> round(v_target_amount - v_current_amount, 2) THEN
    RAISE EXCEPTION 'Upgrade amount does not match configured tier prices'
      USING ERRCODE = '22023';
  END IF;

  UPDATE public.users
  SET tier = v_target_tier
  WHERE id = v_user_id;

  UPDATE public.payments
  SET status = 'approved',
      reviewed_by = auth.uid(),
      reviewed_at = now(),
      admin_note = 'Tier upgrade to ' || v_target_tier
  WHERE id = p_payment_id;

  PERFORM public.platform_credit(
    round(v_amount * 0.15, 2),
    'upgrade_fee',
    p_payment_id,
    'Upgrade to ' || v_target_tier || ' (payment ' || p_payment_id || ')',
    auth.uid()
  );

  INSERT INTO public.notifications (user_id, title, message, notification_type, reference_id)
  VALUES (
    v_user_id,
    'Tier Upgraded',
    'Your account has been upgraded to ' || initcap(v_target_tier) || '.',
    'tier_upgraded',
    p_payment_id
  );

  RETURN jsonb_build_object(
    'status', 'upgraded',
    'user_id', v_user_id,
    'new_tier', v_target_tier
  );
END;
$$;

REVOKE ALL ON FUNCTION public.approve_upgrade_payment(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.approve_upgrade_payment(uuid, uuid) TO authenticated;
