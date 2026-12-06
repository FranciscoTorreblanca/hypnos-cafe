CREATE OR REPLACE FUNCTION public.can_view_business_profile(_profile_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
 SELECT auth.uid() IS NOT NULL AND (
  _profile_id = auth.uid() OR public.is_super_admin() OR (
   public.is_member_of(public.current_business_id()) AND EXISTS (
    SELECT 1 FROM public.business_members bm
    WHERE bm.user_id = _profile_id AND bm.business_id = public.current_business_id()
   )
  )
 );
$$;
REVOKE ALL ON FUNCTION public.can_view_business_profile(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_view_business_profile(uuid) TO authenticated, service_role;

ALTER POLICY "Authenticated can view order items" ON public.order_items TO authenticated USING (auth.uid() IS NOT NULL AND business_id = public.current_business_id() AND public.is_member_of(business_id));
ALTER POLICY "Auth can view balance adjustments" ON public.balance_adjustments TO authenticated USING (auth.uid() IS NOT NULL AND business_id = public.current_business_id() AND public.is_member_of(business_id));
ALTER POLICY "Authenticated can view till transactions" ON public.till_transactions TO authenticated USING (auth.uid() IS NOT NULL AND business_id = public.current_business_id() AND public.is_member_of(business_id));
ALTER POLICY "Auth can view recurring expenses" ON public.recurring_expenses TO authenticated USING (auth.uid() IS NOT NULL AND business_id = public.current_business_id() AND public.is_member_of(business_id));
ALTER POLICY "Anon can view by member code" ON public.loyalty_members TO anon USING (false);
ALTER POLICY "Authenticated can view ticket prints" ON public.ticket_prints TO authenticated USING (auth.uid() IS NOT NULL AND business_id = public.current_business_id() AND public.is_member_of(business_id));
ALTER POLICY "Authenticated can view payments" ON public.payments TO authenticated USING (auth.uid() IS NOT NULL AND business_id = public.current_business_id() AND public.is_member_of(business_id));
ALTER POLICY "Anyone authenticated can view ingredients" ON public.ingredients TO authenticated USING (auth.uid() IS NOT NULL AND business_id = public.current_business_id() AND public.is_member_of(business_id));
ALTER POLICY "Authenticated can view tickets" ON public.tickets TO authenticated USING (auth.uid() IS NOT NULL AND business_id = public.current_business_id() AND public.is_member_of(business_id));
ALTER POLICY "Users can view all profiles" ON public.profiles TO authenticated USING (public.can_view_business_profile(id));
ALTER POLICY "Authenticated can view loyalty visits" ON public.loyalty_visits TO authenticated USING (auth.uid() IS NOT NULL AND business_id = public.current_business_id() AND public.is_member_of(business_id));
ALTER POLICY "Authenticated can view reservations" ON public.reservations TO authenticated USING (auth.uid() IS NOT NULL AND business_id = public.current_business_id() AND public.is_member_of(business_id));
ALTER POLICY "Authenticated can view cost items" ON public.event_cost_items TO authenticated USING (auth.uid() IS NOT NULL AND business_id = public.current_business_id() AND public.is_member_of(business_id));
ALTER POLICY "Anyone authenticated can view item ingredients" ON public.menu_item_ingredients TO authenticated USING (auth.uid() IS NOT NULL AND business_id = public.current_business_id() AND public.is_member_of(business_id));
ALTER POLICY "Anon can view active coupons list" ON public.loyalty_member_coupons TO anon USING (false);
ALTER POLICY "Authenticated can view member coupons" ON public.loyalty_member_coupons TO authenticated USING (auth.uid() IS NOT NULL AND business_id = public.current_business_id() AND public.is_member_of(business_id));
ALTER POLICY "Authenticated can view orders" ON public.orders TO authenticated USING (auth.uid() IS NOT NULL AND business_id = public.current_business_id() AND public.is_member_of(business_id));
ALTER POLICY "Auth can view expense entries" ON public.expense_entries TO authenticated USING (auth.uid() IS NOT NULL AND business_id = public.current_business_id() AND public.is_member_of(business_id));

ALTER POLICY "menu_images_select" ON storage.objects TO anon, authenticated USING (
 bucket_id = 'menu-images' AND (
  (auth.uid() IS NOT NULL AND EXISTS (
   SELECT 1 FROM public.businesses b
   WHERE b.id::text = split_part(storage.objects.name, '/', 1)
   AND public.is_member_of(b.id)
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