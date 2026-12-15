ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS country text NOT NULL DEFAULT '' CHECK (length(country) <= 80);
GRANT UPDATE (country) ON public.profiles TO authenticated;