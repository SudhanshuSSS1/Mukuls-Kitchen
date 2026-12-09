import { z } from 'zod';

export const loginSchema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

export const registerSchema = z.object({
  full_name: z.string().min(2, 'Full name is required'),
  email: z.string().email('Enter a valid email address'),
  phone: z
    .string()
    .regex(/^[0-9+\s-]{10,15}$/, 'Enter a valid 10-digit mobile number'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

export const forgotPasswordSchema = z.object({
  email: z.string().email('Enter a valid email address'),
});

export const addressSchema = z.object({
  label: z.string().min(1, 'Label is required').max(30),
  recipient_name: z.string().min(2, 'Recipient name is required'),
  phone: z
    .string()
    .regex(/^[0-9+\s-]{10,15}$/, 'Enter a valid mobile number'),
  address_line: z.string().min(5, 'Full street address is required'),
  landmark: z.string().optional().nullable(),
  city: z.string().min(2, 'City is required'),
  pincode: z.string().regex(/^[0-9]{5,6}$/, 'Enter a valid 5 or 6 digit pincode'),
  delivery_instructions: z.string().optional().nullable(),
  is_default: z.boolean().optional(),
});

export const checkoutOrderSchema = z.object({
  order_type: z.enum(['delivery', 'pickup']),
  payment_method: z.enum(['upi', 'debit_card', 'credit_card', 'cod']),
  customer_name: z.string().min(2, 'Customer name is required'),
  customer_phone: z
    .string()
    .regex(/^[0-9+\s-]{10,15}$/, 'Enter a valid mobile number'),
  delivery_address: z
    .object({
      address_line: z.string().min(5),
      landmark: z.string().optional().nullable(),
      city: z.string().min(2),
      pincode: z.string().regex(/^[0-9]{5,6}$/),
    })
    .optional()
    .nullable(),
  delivery_instructions: z.string().max(300).optional().nullable(),
  coupon_code: z.string().optional().nullable(),
  idempotency_key: z.string().min(8),
  items: z
    .array(
      z.object({
        product_id: z.string().uuid(),
        variant_id: z.string().uuid().optional().nullable(),
        customization_ids: z.array(z.string().uuid()).optional().default([]),
        quantity: z.number().int().min(1).max(50),
      })
    )
    .min(1, 'Cart cannot be empty'),
});

export const productSchema = z.object({
  category_id: z.string().uuid('Select a category'),
  name: z.string().min(2, 'Product name is required'),
  slug: z.string().min(2).optional(),
  description: z.string().optional().nullable(),
  price: z.coerce.number().min(0, 'Price must be 0 or greater'),
  discount_price: z.coerce.number().min(0).optional().nullable(),
  is_veg: z.boolean().default(true),
  prep_time_mins: z.coerce.number().int().min(1).default(20),
  ingredients_info: z.string().optional().nullable(),
  allergens: z.string().optional().nullable(),
  is_available: z.boolean().default(true),
  is_featured: z.boolean().default(false),
  is_bestseller: z.boolean().default(false),
  is_todays_special: z.boolean().default(false),
});

export const categorySchema = z.object({
  name: z.string().min(2, 'Category name is required'),
  slug: z.string().min(2).optional(),
  description: z.string().optional().nullable(),
  image_url: z.string().url().optional().nullable().or(z.literal('')),
  display_order: z.coerce.number().int().min(0).default(0),
  is_active: z.boolean().default(true),
});

export const couponSchema = z.object({
  code: z
    .string()
    .min(3, 'Code must be at least 3 characters')
    .max(24)
    .transform((v) => v.trim().toUpperCase()),
  description: z.string().optional().nullable(),
  discount_type: z.enum(['percentage', 'fixed']),
  discount_value: z.coerce.number().positive('Discount value must be > 0'),
  min_order_value: z.coerce.number().min(0).default(0),
  max_discount: z.coerce.number().min(0).optional().nullable(),
  starts_at: z.string().optional().nullable(),
  expires_at: z.string().optional().nullable(),
  usage_limit: z.coerce.number().int().positive().optional().nullable(),
  per_customer_limit: z.coerce.number().int().positive().default(1),
  is_active: z.boolean().default(true),
});

export const ingredientSchema = z.object({
  name: z.string().min(2, 'Ingredient name is required'),
  unit: z.string().min(1, 'Unit is required'),
  available_quantity: z.coerce.number().min(0),
  min_stock_level: z.coerce.number().min(0),
  cost_per_unit: z.coerce.number().min(0).default(0),
});

export const businessSettingsSchema = z.object({
  brand_name: z.string().min(2, 'Brand name is required'),
  tagline: z.string().optional().nullable(),
  logo_url: z.string().optional().nullable(),
  banner_url: z.string().optional().nullable(),
  address: z.string().min(5, 'Address is required'),
  city: z.string().min(2, 'City is required'),
  pincode: z.string().min(4, 'Pincode is required'),
  phone: z.string().min(7, 'Contact number is required'),
  whatsapp_number: z.string().optional().nullable(),
  email: z.string().email('Enter a valid email'),
  opening_hours: z.string().min(2),
  closing_hours: z.string().min(2),
  is_open: z.boolean(),
  delivery_charge: z.coerce.number().min(0),
  free_delivery_above: z.coerce.number().min(0),
  min_order_value: z.coerce.number().min(0),
  tax_percentage: z.coerce.number().min(0).max(100),
  serviceable_pincodes: z.array(z.string()).default([]),
  delivery_radius_km: z.coerce.number().min(0).default(8),
  pickup_enabled: z.boolean(),
  auto_accept_orders: z.boolean(),
  inventory_deduct_on_status: z.enum(['placed', 'accepted', 'preparing']),
  cancellation_allowed_until: z.enum(['placed', 'accepted']),
  social_links: z
    .object({
      instagram: z.string().optional(),
      facebook: z.string().optional(),
      twitter: z.string().optional(),
    })
    .optional(),
});
