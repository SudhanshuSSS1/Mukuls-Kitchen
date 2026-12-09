-- ============================================================================
-- seed.sql
-- Clearly labeled development sample data for My Cloud Kitchen
-- Safe to run multiple times (uses ON CONFLICT DO NOTHING where applicable)
-- ============================================================================

-- 1. Business Settings (single default row if empty)
INSERT INTO public.business_settings (
  id,
  brand_name,
  tagline,
  address,
  city,
  pincode,
  phone,
  whatsapp_number,
  email,
  opening_hours,
  closing_hours,
  is_open,
  delivery_charge,
  free_delivery_above,
  min_order_value,
  tax_percentage,
  serviceable_pincodes,
  delivery_radius_km,
  pickup_enabled,
  auto_accept_orders,
  inventory_deduct_on_status,
  cancellation_allowed_until,
  social_links
)
SELECT
  '00000000-0000-0000-0000-000000000001'::uuid,
  'Mukuls Kitchen',
  'Chef-Crafted Comfort Food, Delivered Piping Hot.',
  '42 Culinary Lane, Koramangala 4th Block',
  'Bengaluru',
  '560034',
  '+91 98765 43210',
  '+91 98765 43210',
  'orders@mycloudkitchen.example',
  '10:00',
  '23:00',
  true,
  40.00,
  499.00,
  149.00,
  5.00,
  ARRAY['560034', '560038', '560047', '560095', '560102'],
  8.0,
  true,
  false,
  'accepted',
  'placed',
  '{"instagram": "https://instagram.com", "facebook": "https://facebook.com", "twitter": "https://x.com"}'::jsonb
WHERE NOT EXISTS (SELECT 1 FROM public.business_settings);

-- 2. Categories
INSERT INTO public.categories (id, name, slug, description, image_url, display_order, is_active) VALUES
  ('10000000-0000-0000-0000-000000000001', 'Starters', 'starters', 'Crispy appetizers and tandoori bites', 'https://images.unsplash.com/photo-1599487488170-d11ec9c172f0?w=600&auto=format&fit=crop&q=80', 1, true),
  ('10000000-0000-0000-0000-000000000002', 'Main Course', 'main-course', 'Rich curries, dals, and chef-special bowls', 'https://images.unsplash.com/photo-1585937421612-70a008356fbe?w=600&auto=format&fit=crop&q=80', 2, true),
  ('10000000-0000-0000-0000-000000000003', 'Biryani', 'biryani', 'Slow-cooked dum biryanis with aromatic spices', 'https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?w=600&auto=format&fit=crop&q=80', 3, true),
  ('10000000-0000-0000-0000-000000000004', 'Pizza', 'pizza', 'Hand-stretched sourdough crusts baked fresh', 'https://images.unsplash.com/photo-1513104890138-7c749659a591?w=600&auto=format&fit=crop&q=80', 4, true),
  ('10000000-0000-0000-0000-000000000005', 'Burgers', 'burgers', 'Juicy smash burgers & crispy herb patties', 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=600&auto=format&fit=crop&q=80', 5, true),
  ('10000000-0000-0000-0000-000000000006', 'Chinese', 'chinese', 'Wok-tossed noodles, fried rice & manchurian', 'https://images.unsplash.com/photo-1585032226651-759b368d7246?w=600&auto=format&fit=crop&q=80', 6, true),
  ('10000000-0000-0000-0000-000000000007', 'Beverages', 'beverages', 'Craft coolers, iced coffees & lassi', 'https://images.unsplash.com/photo-1544145945-f90425340c7e?w=600&auto=format&fit=crop&q=80', 7, true),
  ('10000000-0000-0000-0000-000000000008', 'Desserts', 'desserts', 'Decadent brownies, gulab jamun & cheesecakes', 'https://images.unsplash.com/photo-1551024601-bec78aea704b?w=600&auto=format&fit=crop&q=80', 8, true)
ON CONFLICT (slug) DO NOTHING;

-- 3. Sample Products
INSERT INTO public.products (
  id, category_id, name, slug, description, price, discount_price, is_veg, prep_time_mins,
  ingredients_info, allergens, is_available, is_featured, is_bestseller, is_todays_special, popularity_score
) VALUES
  ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'Smoked Paneer Tikka', 'smoked-paneer-tikka', 'Char-grilled cottage cheese cubes marinated in hung curd, Kashmiri chilli, and aromatic garam masala, served with mint chutney.', 260.00, 229.00, true, 18, 'Paneer, Yogurt, Bell Peppers, Spices, Mint', 'Dairy', true, true, true, false, 95),
  ('20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000001', 'Peri-Peri Chicken Wings', 'peri-peri-chicken-wings', 'Crispy oven-roasted chicken wings tossed in house-made smoky peri-peri glaze and garlic butter.', 290.00, NULL, false, 20, 'Chicken Wings, Peri-Peri Chilli, Garlic, Butter', 'Dairy', true, false, true, false, 88),
  ('20000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000002', 'Old Delhi Butter Chicken', 'old-delhi-butter-chicken', 'Tender tandoori chicken simmered in velvety tomato-cashew makhani gravy finished with fenugreek and cream.', 360.00, 329.00, false, 25, 'Chicken Tikka, Tomatoes, Cashews, Butter, Cream, Kasuri Methi', 'Dairy, Tree Nuts', true, true, true, true, 99),
  ('20000000-0000-0000-0000-000000000004', '10000000-0000-0000-0000-000000000002', 'Paneer Lababdar Bowl', 'paneer-lababdar-bowl', 'Creamy spiced onion-tomato gravy with soft paneer cubes, served alongside jeera rice or flaky laccha paratha.', 310.00, 279.00, true, 22, 'Paneer, Onions, Tomatoes, Cream, Cumin, Whole Wheat Flour', 'Dairy, Gluten', true, true, false, true, 84),
  ('20000000-0000-0000-0000-000000000005', '10000000-0000-0000-0000-000000000003', 'Hyderabadi Chicken Dum Biryani', 'hyderabadi-chicken-dum-biryani', 'Long-grain aged basmati rice layered with saffron-marinated chicken, caramelized onions, and fresh mint, slow-cooked on dum. Served with mirchi ka salan & raita.', 349.00, 299.00, false, 28, 'Aged Basmati Rice, Chicken, Saffron, Ghee, Mint, Fried Onions', 'Dairy', true, true, true, true, 100),
  ('20000000-0000-0000-0000-000000000006', '10000000-0000-0000-0000-000000000003', 'Subz Dum Biryani', 'subz-dum-biryani', 'Fragrant basmati rice steamed with seasonal vegetables, paneer, saffron milk, and whole spices. Served with cooling burhani raita.', 289.00, 249.00, true, 24, 'Basmati Rice, Carrot, Beans, Cauliflower, Paneer, Ghee, Saffron', 'Dairy', true, false, false, false, 78),
  ('20000000-0000-0000-0000-000000000007', '10000000-0000-0000-0000-000000000004', 'Margherita Burrata Pizza', 'margherita-burrata-pizza', '48-hour fermented sourdough crust topped with San Marzano tomato sauce, fior di latte mozzarella, fresh basil, and extra virgin olive oil.', 399.00, 349.00, true, 20, 'Sourdough Wheat Crust, Tomato Sauce, Mozzarella, Fresh Basil, Olive Oil', 'Gluten, Dairy', true, true, true, false, 92),
  ('20000000-0000-0000-0000-000000000008', '10000000-0000-0000-0000-000000000004', 'Smoky BBQ Chicken Pizza', 'smoky-bbq-chicken-pizza', 'Wood-fired style crust loaded with hickory BBQ chicken, red onions, roasted bell peppers, and bubbling cheddar-mozzarella blend.', 449.00, NULL, false, 22, 'Sourdough Crust, Chicken, BBQ Sauce, Mozzarella, Onions, Peppers', 'Gluten, Dairy', true, false, true, false, 86),
  ('20000000-0000-0000-0000-000000000009', '10000000-0000-0000-0000-000000000005', 'Crispy Herb Smash Burger', 'crispy-herb-smash-burger', 'Crunchy vegetable and herb patty with melted cheddar, pickled jalapenos, caramelized onions, and chipotle mayo in a toasted brioche bun.', 219.00, 189.00, true, 15, 'Brioche Bun, Potato & Herb Patty, Cheddar, Jalapenos, Chipotle Mayo', 'Gluten, Dairy', true, false, true, false, 81),
  ('20000000-0000-0000-0000-000000000010', '10000000-0000-0000-0000-000000000005', 'Double Nashville Chicken Burger', 'double-nashville-chicken-burger', 'Buttermilk-fried spicy chicken fillet stacked with coleslaw, dill pickles, and signature comeback sauce.', 269.00, 239.00, false, 18, 'Brioche Bun, Fried Chicken, Coleslaw, Pickles, Hot Spice Oil', 'Gluten, Dairy, Egg', true, true, false, true, 90),
  ('20000000-0000-0000-0000-000000000011', '10000000-0000-0000-0000-000000000006', 'Chilli Garlic Hakka Noodles', 'chilli-garlic-hakka-noodles', 'High-flame wok-tossed noodles with crunchy julienned vegetables, roasted garlic, and dark soy.', 229.00, 199.00, true, 16, 'Wheat Noodles, Cabbage, Carrots, Bell Peppers, Garlic, Soy Sauce', 'Gluten, Soy', true, false, true, false, 85),
  ('20000000-0000-0000-0000-000000000012', '10000000-0000-0000-0000-000000000007', 'Classic Mint Mojito Cooler', 'classic-mint-mojito-cooler', 'Chilled sparkling lime cooler muddled with garden-fresh mint leaves and organic cane syrup.', 119.00, 99.00, true, 5, 'Lime, Fresh Mint, Soda, Cane Sugar', 'None', true, false, false, false, 76),
  ('20000000-0000-0000-0000-000000000013', '10000000-0000-0000-0000-000000000007', 'Hazelnut Cold Brew Shake', 'hazelnut-cold-brew-shake', '18-hour slow-steeped Arabica cold brew blended with roasted hazelnut gelato and chilled milk.', 159.00, NULL, true, 6, 'Arabica Coffee, Milk, Hazelnut Syrup, Gelato', 'Dairy, Tree Nuts', true, true, false, false, 82),
  ('20000000-0000-0000-0000-000000000014', '10000000-0000-0000-0000-000000000008', 'Warm Belgian Chocolate Brownie', 'warm-belgian-chocolate-brownie', 'Fudgy dark chocolate walnut brownie drizzled with warm chocolate ganache.', 169.00, 149.00, true, 10, '70% Dark Chocolate, Butter, Flour, Sugar, Walnuts', 'Gluten, Dairy, Tree Nuts', true, true, true, false, 91)
ON CONFLICT (slug) DO NOTHING;

-- 4. Product Images
INSERT INTO public.product_images (product_id, image_url, alt_text, display_order, is_primary)
SELECT p.id, v.image_url, p.name, 0, true
FROM (VALUES
  ('smoked-paneer-tikka', 'https://images.unsplash.com/photo-1599487488170-d11ec9c172f0?w=800&auto=format&fit=crop&q=80'),
  ('peri-peri-chicken-wings', 'https://images.unsplash.com/photo-1527477396000-e27163b481c2?w=800&auto=format&fit=crop&q=80'),
  ('old-delhi-butter-chicken', 'https://images.unsplash.com/photo-1603894584373-5ac82b2ae398?w=800&auto=format&fit=crop&q=80'),
  ('paneer-lababdar-bowl', 'https://images.unsplash.com/photo-1631452180519-c014fe946bc7?w=800&auto=format&fit=crop&q=80'),
  ('hyderabadi-chicken-dum-biryani', 'https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?w=800&auto=format&fit=crop&q=80'),
  ('subz-dum-biryani', 'https://images.unsplash.com/photo-1589302168068-964664d93dc0?w=800&auto=format&fit=crop&q=80'),
  ('margherita-burrata-pizza', 'https://images.unsplash.com/photo-1574071318508-1cdbab80d002?w=800&auto=format&fit=crop&q=80'),
  ('smoky-bbq-chicken-pizza', 'https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?w=800&auto=format&fit=crop&q=80'),
  ('crispy-herb-smash-burger', 'https://images.unsplash.com/photo-1550547660-d9450f859349?w=800&auto=format&fit=crop&q=80'),
  ('double-nashville-chicken-burger', 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=800&auto=format&fit=crop&q=80'),
  ('chilli-garlic-hakka-noodles', 'https://images.unsplash.com/photo-1585032226651-759b368d7246?w=800&auto=format&fit=crop&q=80'),
  ('classic-mint-mojito-cooler', 'https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?w=800&auto=format&fit=crop&q=80'),
  ('hazelnut-cold-brew-shake', 'https://images.unsplash.com/photo-1461023058943-07fcbe16d735?w=800&auto=format&fit=crop&q=80'),
  ('warm-belgian-chocolate-brownie', 'https://images.unsplash.com/photo-1564355808539-22fda35bed7e?w=800&auto=format&fit=crop&q=80')
) AS v(slug, image_url)
JOIN public.products p ON p.slug = v.slug
WHERE NOT EXISTS (
  SELECT 1 FROM public.product_images pi WHERE pi.product_id = p.id
);

-- 5. Product Variants
INSERT INTO public.product_variants (product_id, name, price_delta, display_order)
SELECT p.id, v.variant_name, v.price_delta, v.display_order
FROM (VALUES
  ('hyderabadi-chicken-dum-biryani', 'Regular (500g)', 0.00, 1),
  ('hyderabadi-chicken-dum-biryani', 'Jumbo Family Pack (1kg)', 220.00, 2),
  ('margherita-burrata-pizza', 'Medium (10 inch)', 0.00, 1),
  ('margherita-burrata-pizza', 'Large (13 inch)', 150.00, 2),
  ('smoky-bbq-chicken-pizza', 'Medium (10 inch)', 0.00, 1),
  ('smoky-bbq-chicken-pizza', 'Large (13 inch)', 170.00, 2)
) AS v(slug, variant_name, price_delta, display_order)
JOIN public.products p ON p.slug = v.slug
WHERE NOT EXISTS (
  SELECT 1 FROM public.product_variants pv WHERE pv.product_id = p.id
);

-- 6. Product Customizations
INSERT INTO public.product_customizations (product_id, group_name, option_name, price_delta, is_required, max_select)
SELECT p.id, v.group_name, v.option_name, v.price_delta, v.is_required, v.max_select
FROM (VALUES
  ('hyderabadi-chicken-dum-biryani', 'Spice Level', 'Medium Spiced', 0.00, false, 1),
  ('hyderabadi-chicken-dum-biryani', 'Spice Level', 'Extra Fiery', 0.00, false, 1),
  ('hyderabadi-chicken-dum-biryani', 'Add-ons', 'Extra Boiled Egg', 25.00, false, 3),
  ('hyderabadi-chicken-dum-biryani', 'Add-ons', 'Extra Burhani Raita', 35.00, false, 3),
  ('margherita-burrata-pizza', 'Add-ons', 'Extra Mozzarella Cheese', 65.00, false, 3),
  ('margherita-burrata-pizza', 'Add-ons', 'Truffle Oil Drizzle', 80.00, false, 3),
  ('crispy-herb-smash-burger', 'Add-ons', 'Double Cheddar Slice', 35.00, false, 3),
  ('crispy-herb-smash-burger', 'Add-ons', 'Peri-Peri Fries Side', 79.00, false, 3)
) AS v(slug, group_name, option_name, price_delta, is_required, max_select)
JOIN public.products p ON p.slug = v.slug
WHERE NOT EXISTS (
  SELECT 1 FROM public.product_customizations pc WHERE pc.product_id = p.id
);

-- 7. Sample Coupons
INSERT INTO public.coupons (code, description, discount_type, discount_value, min_order_value, max_discount, usage_limit, per_customer_limit, is_active) VALUES
  ('WELCOME20', '20% off up to ₹120 on orders above ₹299', 'percentage', 20.00, 299.00, 120.00, 1000, 1, true),
  ('FLAT50', 'Flat ₹50 off on orders above ₹249', 'fixed', 50.00, 249.00, NULL, 500, 3, true),
  ('FEAST100', 'Flat ₹100 off on orders above ₹699', 'fixed', 100.00, 699.00, NULL, 250, 2, true)
ON CONFLICT (code) DO NOTHING;

-- 8. Sample Ingredients & Recipes
INSERT INTO public.ingredients (id, name, unit, available_quantity, min_stock_level, cost_per_unit) VALUES
  ('30000000-0000-0000-0000-000000000001', 'Aged Basmati Rice', 'kg', 45.000, 10.000, 120.00),
  ('30000000-0000-0000-0000-000000000002', 'Fresh Paneer', 'kg', 18.000, 5.000, 360.00),
  ('30000000-0000-0000-0000-000000000003', 'Boneless Chicken', 'kg', 25.000, 8.000, 280.00),
  ('30000000-0000-0000-0000-000000000004', 'Mozzarella Cheese', 'kg', 12.000, 4.000, 480.00),
  ('30000000-0000-0000-0000-000000000005', 'Sourdough Pizza Base', 'pcs', 40.000, 12.000, 45.00),
  ('30000000-0000-0000-0000-000000000006', 'Brioche Burger Buns', 'pcs', 60.000, 15.000, 22.00),
  ('30000000-0000-0000-0000-000000000007', 'Makhani Gravy Base', 'liters', 14.000, 4.000, 180.00),
  ('30000000-0000-0000-0000-000000000008', 'Dark Chocolate Couverture', 'kg', 3.500, 5.000, 650.00)
ON CONFLICT (name) DO NOTHING;

INSERT INTO public.recipes (product_id, ingredient_id, quantity_required)
SELECT p.id, i.id, v.qty
FROM (VALUES
  ('hyderabadi-chicken-dum-biryani', 'Aged Basmati Rice', 0.250),
  ('hyderabadi-chicken-dum-biryani', 'Boneless Chicken', 0.220),
  ('subz-dum-biryani', 'Aged Basmati Rice', 0.250),
  ('subz-dum-biryani', 'Fresh Paneer', 0.080),
  ('smoked-paneer-tikka', 'Fresh Paneer', 0.220),
  ('old-delhi-butter-chicken', 'Boneless Chicken', 0.240),
  ('old-delhi-butter-chicken', 'Makhani Gravy Base', 0.250),
  ('margherita-burrata-pizza', 'Sourdough Pizza Base', 1.000),
  ('margherita-burrata-pizza', 'Mozzarella Cheese', 0.140),
  ('crispy-herb-smash-burger', 'Brioche Burger Buns', 1.000),
  ('warm-belgian-chocolate-brownie', 'Dark Chocolate Couverture', 0.090)
) AS v(slug, ing_name, qty)
JOIN public.products p ON p.slug = v.slug
JOIN public.ingredients i ON i.name = v.ing_name
ON CONFLICT (product_id, ingredient_id) DO NOTHING;
