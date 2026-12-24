BEGIN;
CREATE TABLE public.profiles (
    id       UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    username TEXT NOT NULL CHECK (username ~ '^[A-Za-z0-9_]{3,20}$')
);
CREATE UNIQUE INDEX idx_profiles_username ON public.profiles (lower(username));

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY own_profile ON public.profiles TO authenticated USING (id = auth.uid());
REVOKE ALL ON public.profiles FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;

-- Lets the sign-up screen check a name without exposing the table
CREATE FUNCTION public.username_available(name TEXT) RETURNS BOOLEAN
LANGUAGE sql SECURITY DEFINER SET search_path = '' AS
$$ SELECT NOT EXISTS (SELECT 1 FROM public.profiles WHERE lower(username) = lower(name)) $$;
GRANT EXECUTE ON FUNCTION public.username_available(TEXT) TO anon, authenticated;

-- Creates the profile when an account is created
CREATE FUNCTION public.create_profile() RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
    IF new.raw_user_meta_data->>'username' ~ '^[A-Za-z0-9_]{3,20}$' THEN
        INSERT INTO public.profiles (id, username)
        VALUES (new.id, new.raw_user_meta_data->>'username')
        ON CONFLICT DO NOTHING;
    END IF;
    RETURN new;
END $$;
CREATE TRIGGER on_user_created AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.create_profile();
COMMIT;
