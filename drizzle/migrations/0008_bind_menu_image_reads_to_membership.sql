ALTER POLICY "menu_images_select" ON storage.objects TO anon, authenticated USING (
 bucket_id = 'menu-images' AND (
  (auth.uid() IS NOT NULL AND (
   public.is_super_admin() OR EXISTS (
    SELECT 1 FROM public.business_members bm
    WHERE bm.user_id = auth.uid()
    AND bm.business_id::text = split_part(storage.objects.name, '/', 1)
   )
  ))
  OR EXISTS (
   SELECT 1 FROM public.menu_entries e
   JOIN public.menus m ON m.id = e.menu_id AND m.business_id = e.business_id
   LEFT JOIN public.menu_items i ON i.id = e.menu_item_id AND i.business_id = m.business_id
   LEFT JOIN public.combos c ON c.id = e.combo_id AND c.business_id = m.business_id
   WHERE m.is_online AND m.status = 'published'
   AND m.business_id::text = split_part(storage.objects.name, '/', 1)
   AND (i.image_url = storage.objects.name OR c.image_url = storage.objects.name)
  )
 )
);