BEGIN;
CREATE TABLE public.admins (user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE);
ALTER TABLE public.admins ENABLE ROW LEVEL SECURITY;   -- no policies: not readable from the app
REVOKE ALL ON public.admins FROM anon, authenticated;

-- The sign-in screen needs game settings before anyone is signed in
GRANT SELECT ON public.games TO anon;
CREATE POLICY read_games_public ON public.games FOR SELECT TO anon USING (true);

CREATE FUNCTION public.require_admin() RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM public.admins WHERE user_id = auth.uid()) THEN
        RAISE EXCEPTION 'Admins only.';
    END IF;
END $$;

CREATE FUNCTION public.admin_overview() RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
    PERFORM public.require_admin();
    RETURN jsonb_build_object(
      'games', (SELECT coalesce(jsonb_agg(jsonb_build_object(
            'id', g.id, 'name', g.name, 'config', g.rank_config,
            'queues', (SELECT jsonb_agg(slug ORDER BY id) FROM public.queues WHERE game_id = g.id),
            'season', (SELECT label FROM public.seasons WHERE game_id = g.id AND is_active))
          ORDER BY g.name), '[]') FROM public.games g),
      'users', (SELECT coalesce(jsonb_agg(jsonb_build_object(
            'username', p.username, 'email', u.email, 'joined', u.created_at,
            'seen', u.last_sign_in_at) ORDER BY u.created_at DESC), '[]')
          FROM auth.users u LEFT JOIN public.profiles p ON p.id = u.id));
END $$;

CREATE FUNCTION public.admin_new_season(game BIGINT, season_label TEXT) RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
    PERFORM public.require_admin();
    UPDATE public.seasons SET is_active = FALSE, ends_at = now()
        WHERE game_id = game AND is_active;
    INSERT INTO public.seasons (game_id, label, starts_at, is_active)
        VALUES (game, season_label, now(), TRUE);
END $$;

-- game = NULL adds a new game. Queues can be added here, not removed.
CREATE FUNCTION public.admin_save_game(game BIGINT, game_name TEXT, config JSONB, queue_names TEXT[])
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE target BIGINT := game;
BEGIN
    PERFORM public.require_admin();
    IF target IS NULL THEN
        INSERT INTO public.games (slug, name, rank_system, rank_config)
        VALUES (lower(regexp_replace(game_name, '[^A-Za-z0-9]+', '-', 'g')), game_name, 'hybrid', config)
        RETURNING id INTO target;
        INSERT INTO public.seasons (game_id, label, starts_at, is_active)
        VALUES (target, 'Season 1', now(), TRUE);
    ELSE
        UPDATE public.games SET name = game_name, rank_config = config WHERE id = target;
    END IF;
    INSERT INTO public.queues (game_id, slug)
        SELECT target, unnest(queue_names) ON CONFLICT DO NOTHING;
END $$;

REVOKE EXECUTE ON FUNCTION public.require_admin(), public.admin_overview(),
    public.admin_new_season(BIGINT, TEXT), public.admin_save_game(BIGINT, TEXT, JSONB, TEXT[])
    FROM public, anon;
GRANT EXECUTE ON FUNCTION public.admin_overview(), public.admin_new_season(BIGINT, TEXT),
    public.admin_save_game(BIGINT, TEXT, JSONB, TEXT[]) TO authenticated;
COMMIT;
