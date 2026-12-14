CREATE POLICY "Super admins can read deposit instruction images"
ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'deposit-instructions' AND public.is_super_admin());

CREATE POLICY "Super admins can upload deposit instruction images"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'deposit-instructions' AND public.is_super_admin());

CREATE POLICY "Super admins can replace deposit instruction images"
ON storage.objects FOR UPDATE TO authenticated
USING (bucket_id = 'deposit-instructions' AND public.is_super_admin())
WITH CHECK (bucket_id = 'deposit-instructions' AND public.is_super_admin());

CREATE POLICY "Super admins can delete deposit instruction images"
ON storage.objects FOR DELETE TO authenticated
USING (bucket_id = 'deposit-instructions' AND public.is_super_admin());