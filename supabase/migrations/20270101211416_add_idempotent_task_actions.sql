ALTER TABLE public.task_instances
  ADD COLUMN IF NOT EXISTS consequence_choice text
    CHECK (consequence_choice IN ('wheel', 'punishment', 'none')),
  ADD COLUMN IF NOT EXISTS consequence_handled_at timestamptz;

CREATE TABLE IF NOT EXISTS public.point_deduction_requests (
  request_id uuid PRIMARY KEY,
  goddess_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  dog_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  points integer NOT NULL CHECK (points > 0),
  reason text NOT NULL,
  new_balance integer,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.point_deduction_requests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.point_deduction_requests FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.deduct_dog_points_once(
  p_request_id uuid,
  p_dog_id uuid,
  p_points integer,
  p_reason text DEFAULT 'Sanction'
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_goddess_id uuid := auth.uid();
  v_reason text := coalesce(nullif(btrim(p_reason), ''), 'Sanction');
  v_request public.point_deduction_requests%ROWTYPE;
  v_dog public.profiles%ROWTYPE;
  v_new_balance integer;
BEGIN
  IF v_goddess_id IS NULL THEN
    RAISE EXCEPTION 'Non authentifié';
  END IF;
  IF p_request_id IS NULL OR p_dog_id IS NULL OR p_points IS NULL OR p_points <= 0 THEN
    RAISE EXCEPTION 'Requête de sanction invalide';
  END IF;

  INSERT INTO public.point_deduction_requests (
    request_id, goddess_id, dog_id, points, reason
  )
  VALUES (p_request_id, v_goddess_id, p_dog_id, p_points, v_reason)
  ON CONFLICT (request_id) DO NOTHING;

  SELECT *
    INTO v_request
    FROM public.point_deduction_requests
   WHERE request_id = p_request_id
   FOR UPDATE;

  IF v_request.goddess_id IS DISTINCT FROM v_goddess_id
     OR v_request.dog_id IS DISTINCT FROM p_dog_id
     OR v_request.points IS DISTINCT FROM p_points
     OR v_request.reason IS DISTINCT FROM v_reason THEN
    RAISE EXCEPTION 'Identifiant de requête déjà utilisé';
  END IF;

  IF v_request.new_balance IS NOT NULL THEN
    RETURN jsonb_build_object(
      'ok', true,
      'already_done', true,
      'new_balance', v_request.new_balance
    );
  END IF;

  SELECT *
    INTO v_dog
    FROM public.profiles
   WHERE id = p_dog_id
   FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Chien introuvable';
  END IF;
  IF v_dog.linked_goddess_id IS DISTINCT FROM v_goddess_id THEN
    RAISE EXCEPTION 'Non autorisé';
  END IF;

  v_new_balance := greatest(0, coalesce(v_dog.points, 0) - p_points);

  UPDATE public.profiles
     SET points = v_new_balance
   WHERE id = p_dog_id;

  UPDATE public.point_deduction_requests
     SET new_balance = v_new_balance
   WHERE request_id = p_request_id;

  RETURN jsonb_build_object(
    'ok', true,
    'already_done', false,
    'new_balance', v_new_balance
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.deduct_dog_points_once(uuid, uuid, integer, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.deduct_dog_points_once(uuid, uuid, integer, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.resolve_task_consequence(
  p_instance_kind text,
  p_instance_id uuid,
  p_outcome text,
  p_choice text,
  p_reason text,
  p_preset_text text,
  p_wheel_id uuid,
  p_date_label date
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_goddess_id uuid;
  v_dog_id uuid;
  v_title text;
  v_status text;
  v_proof_path text;
  v_handled_choice text;
  v_handled_at timestamptz;
  v_expires_at timestamptz;
  v_stored_choice text;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Non authentifié';
  END IF;
  IF p_instance_kind IS NULL OR p_instance_kind NOT IN ('task', 'random') THEN
    RAISE EXCEPTION 'Type de tâche invalide';
  END IF;
  IF p_choice IS NULL OR p_choice NOT IN ('none', 'preset', 'wheel') THEN
    RAISE EXCEPTION 'Choix de conséquence invalide';
  END IF;
  IF p_reason IS NULL OR p_date_label IS NULL THEN
    RAISE EXCEPTION 'Motif ou date manquant';
  END IF;
  IF p_choice = 'preset' AND nullif(btrim(p_preset_text), '') IS NULL THEN
    RAISE EXCEPTION 'Punition prédéfinie manquante';
  END IF;

  v_stored_choice := CASE WHEN p_choice = 'preset' THEN 'punishment' ELSE p_choice END;

  IF p_instance_kind = 'task' THEN
    SELECT goddess_id, dog_id, title_snapshot, status, proof_path,
           consequence_choice, consequence_handled_at, NULL::timestamptz
      INTO v_goddess_id, v_dog_id, v_title, v_status, v_proof_path,
           v_handled_choice, v_handled_at, v_expires_at
      FROM public.task_instances
     WHERE id = p_instance_id
     FOR UPDATE;
  ELSE
    SELECT goddess_id, dog_id, title, status, proof_url,
           consequence_choice, consequence_handled_at, expires_at
      INTO v_goddess_id, v_dog_id, v_title, v_status, v_proof_path,
           v_handled_choice, v_handled_at, v_expires_at
      FROM public.random_task_instances
     WHERE id = p_instance_id
     FOR UPDATE;
  END IF;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Tâche introuvable';
  END IF;
  IF v_goddess_id IS DISTINCT FROM auth.uid() THEN
    RAISE EXCEPTION 'Non autorisé';
  END IF;
  IF v_handled_at IS NOT NULL THEN
    RETURN jsonb_build_object(
      'ok', true,
      'already_handled', true,
      'choice', v_handled_choice
    );
  END IF;

  IF p_instance_kind = 'task' THEN
    IF p_outcome = 'rejected' AND v_status <> 'submitted' THEN
      RAISE EXCEPTION 'Cette preuve ne peut plus être refusée';
    END IF;
    IF p_outcome = 'missed' AND v_status NOT IN ('pending', 'missed') THEN
      RAISE EXCEPTION 'Cette tâche ne peut pas être déclarée manquée';
    END IF;
    IF p_outcome IS NULL OR p_outcome NOT IN ('rejected', 'missed') THEN
      RAISE EXCEPTION 'Décision de tâche invalide';
    END IF;

    UPDATE public.task_instances
       SET status = p_outcome,
           is_overdue = false,
           proof_path = NULL,
           consequence_choice = v_stored_choice,
           consequence_handled_at = now()
     WHERE id = p_instance_id;
  ELSE
    IF p_outcome = 'refused' AND v_status <> 'submitted' THEN
      RAISE EXCEPTION 'Cet ordre ne peut plus être refusé';
    END IF;
    IF p_outcome = 'expired'
       AND NOT (
         v_status = 'expired'
         OR (v_status = 'active' AND v_expires_at <= now())
       ) THEN
      RAISE EXCEPTION 'Cet ordre n’a pas expiré';
    END IF;
    IF p_outcome IS NULL OR p_outcome NOT IN ('refused', 'expired') THEN
      RAISE EXCEPTION 'Décision d’ordre surprise invalide';
    END IF;

    UPDATE public.random_task_instances
       SET status = p_outcome,
           proof_url = NULL,
           consequence_choice = v_stored_choice,
           consequence_handled_at = now()
     WHERE id = p_instance_id;
  END IF;

  IF p_choice = 'preset' THEN
    INSERT INTO public.punishment_logs (
      goddess_id, dog_id, wheel_name, result, reason, date_label, status
    )
    VALUES (
      auth.uid(), v_dog_id, 'Prédéfinie', btrim(p_preset_text),
      p_reason, p_date_label, 'pending'
    );
  ELSIF p_choice = 'wheel' THEN
    IF p_wheel_id IS NOT NULL AND NOT EXISTS (
      SELECT 1
        FROM public.punishment_wheels
       WHERE id = p_wheel_id
         AND goddess_id = auth.uid()
    ) THEN
      RAISE EXCEPTION 'Roue introuvable ou non autorisée';
    END IF;

    INSERT INTO public.pending_wheel_spins (goddess_id, dog_id, wheel_id, reason)
    VALUES (auth.uid(), v_dog_id, p_wheel_id, p_reason);
  END IF;

  RETURN jsonb_build_object(
    'ok', true,
    'already_handled', false,
    'choice', v_stored_choice,
    'proof_path', v_proof_path
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.resolve_task_consequence(text, uuid, text, text, text, text, uuid, date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.resolve_task_consequence(text, uuid, text, text, text, text, uuid, date) TO authenticated;
