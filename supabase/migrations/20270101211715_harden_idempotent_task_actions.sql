CREATE POLICY point_deduction_requests_select_own
  ON public.point_deduction_requests
  FOR SELECT
  TO authenticated
  USING (goddess_id = (SELECT auth.uid()));

CREATE POLICY point_deduction_requests_insert_own
  ON public.point_deduction_requests
  FOR INSERT
  TO authenticated
  WITH CHECK (
    goddess_id = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1
        FROM public.profiles p
       WHERE p.id = point_deduction_requests.dog_id
         AND p.role = 'dog'
         AND p.linked_goddess_id = (SELECT auth.uid())
    )
  );

CREATE POLICY point_deduction_requests_update_own
  ON public.point_deduction_requests
  FOR UPDATE
  TO authenticated
  USING (goddess_id = (SELECT auth.uid()))
  WITH CHECK (goddess_id = (SELECT auth.uid()));

GRANT SELECT ON TABLE public.point_deduction_requests TO authenticated;
GRANT INSERT (request_id, goddess_id, dog_id, points, reason)
  ON TABLE public.point_deduction_requests TO authenticated;
GRANT UPDATE (new_balance)
  ON TABLE public.point_deduction_requests TO authenticated;

ALTER FUNCTION public.deduct_dog_points_once(uuid, uuid, integer, text) SECURITY INVOKER;
ALTER FUNCTION public.resolve_task_consequence(text, uuid, text, text, text, text, uuid, date) SECURITY INVOKER;

REVOKE ALL ON FUNCTION public.deduct_dog_points(uuid, integer, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.deduct_dog_points(uuid, integer, text) TO authenticated;
