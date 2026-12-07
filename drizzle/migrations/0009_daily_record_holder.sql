DROP FUNCTION IF EXISTS public.daily_best_time(text);

CREATE FUNCTION public.daily_best_time(p_date text)
RETURNS TABLE(solve_time integer, player_name text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT s.solve_time, s.player_name
  FROM public.daily_scores AS s
  WHERE s.date = p_date
  ORDER BY s.solve_time ASC, s.created_at ASC, s.id ASC
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.daily_best_time(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.daily_best_time(text) TO anon, authenticated;
