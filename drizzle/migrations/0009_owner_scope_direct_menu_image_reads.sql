ALTER POLICY "menu_images_select" ON storage.objects TO authenticated USING (
 bucket_id = 'menu-images'
 AND owner_id = auth.uid()::text
 AND public.is_member_of((split_part(name, '/', 1))::uuid)
);