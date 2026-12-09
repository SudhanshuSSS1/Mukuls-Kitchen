'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { Minus, Plus, Trash2, ShoppingBag, TicketPercent, ArrowRight } from 'lucide-react';
import { toast } from 'sonner';
import { useCart } from '@/components/shared/CartProvider';
import { useAuth } from '@/components/shared/AuthProvider';
import { VegBadge } from '@/components/shared/VegBadge';
import { EmptyState } from '@/components/shared/EmptyState';
import { formatCurrency } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export default function CartPage() {
  const { user } = useAuth();
  const {
    items,
    subtotal,
    couponCode,
    setCouponCode,
    updateQuantity,
    removeItem,
  } = useCart();

  const [couponInput, setCouponInput] = useState(couponCode || '');
  const [pricing, setPricing] = useState(null);
  const [pricingError, setPricingError] = useState('');
  const [validating, setValidating] = useState(false);

  const refreshPricing = useCallback(
    async (codeToApply = couponCode) => {
      if (items.length === 0) {
        setPricing(null);
        setPricingError('');
        return;
      }
      setValidating(true);
      setPricingError('');
      try {
        const res = await fetch('/api/coupons/validate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            order_type: 'delivery',
            coupon_code: codeToApply,
            items: items.map((i) => ({
              product_id: i.product_id,
              variant_id: i.variant_id || null,
              customization_ids: (i.selected_customizations || []).map((c) => c.id),
              quantity: i.quantity,
            })),
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          setPricingError(data.error);
          if (codeToApply) {
            setCouponCode('');
          }
        } else {
          setPricing(data.pricing);
        }
      } catch {
        setPricingError('Unable to calculate totals right now.');
      } finally {
        setValidating(false);
      }
    },
    [items, couponCode, setCouponCode]
  );

  useEffect(() => {
    refreshPricing(couponCode);
  }, [items.length, subtotal, couponCode, refreshPricing]);

  const handleApplyCoupon = async (e) => {
    e.preventDefault();
    const code = couponInput.trim().toUpperCase();
    setCouponCode(code);
    await refreshPricing(code);
    if (code) toast.success('Coupon checked');
  };

  if (items.length === 0) {
    return (
      <div className="container py-12">
        <EmptyState
          icon={ShoppingBag}
          title="Your cart is empty"
          description="Explore our freshly cooked menu and add your favorite dishes."
          actionHref="/menu"
          actionLabel="Browse Food Menu"
        />
      </div>
    );
  }

  return (
    <div className="container py-8 space-y-6">
      <h1 className="text-3xl font-bold tracking-tight">Your Cart</h1>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
        {/* Items */}
        <div className="lg:col-span-2 space-y-3">
          {items.map((item) => (
            <Card key={item.id}>
              <CardContent className="flex flex-col sm:flex-row sm:items-center gap-4 p-4">
                <div className="flex items-center gap-3.5 flex-1 min-w-0">
                  <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-lg bg-muted">
                    {item.image_url && (
                      <Image src={item.image_url} alt={item.product_name} fill className="object-cover" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center gap-2">
                      <VegBadge isVeg={item.is_veg} />
                      <Link href={`/product/${item.slug}`} className="font-semibold hover:text-primary truncate">
                        {item.product_name}
                      </Link>
                    </div>
                    {item.variant_name && (
                      <p className="text-xs text-muted-foreground">Size: {item.variant_name}</p>
                    )}
                    {item.selected_customizations?.length > 0 && (
                      <p className="text-xs text-muted-foreground">
                        Add-ons: {item.selected_customizations.map((c) => c.option_name).join(', ')}
                      </p>
                    )}
                    <p className="text-sm font-bold text-primary">
                      {formatCurrency(item.unit_price * item.quantity)}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-2 pt-2 sm:pt-0 border-t sm:border-t-0">
                  <div className="flex items-center rounded-lg border">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      onClick={() => updateQuantity(item.id, item.quantity - 1)}
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </Button>
                    <span className="w-7 text-center text-sm font-semibold">{item.quantity}</span>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      onClick={() => updateQuantity(item.id, item.quantity + 1)}
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="text-rose-500"
                    onClick={() => removeItem(item.id)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Summary & Coupon */}
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Apply Coupon</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleApplyCoupon} className="flex gap-2">
                <div className="relative flex-1">
                  <TicketPercent className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="WELCOME20"
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                    className="pl-9 font-mono"
                  />
                </div>
                <Button type="submit" variant="outline" disabled={validating}>
                  Apply
                </Button>
              </form>
              {pricingError && (
                <p className="mt-2 text-xs text-amber-700 bg-amber-50 rounded-md p-2 border border-amber-200">
                  {pricingError}
                </p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Bill Summary</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Item Subtotal</span>
                <span className="font-medium">{formatCurrency(pricing?.subtotal ?? subtotal)}</span>
              </div>
              {Number(pricing?.discount_amount || 0) > 0 && (
                <div className="flex justify-between text-emerald-600">
                  <span>Coupon Discount ({couponCode})</span>
                  <span>-{formatCurrency(pricing.discount_amount)}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-muted-foreground">Delivery Charge</span>
                <span>
                  {pricing ? (
                    Number(pricing.delivery_charge) === 0 ? (
                      <span className="text-emerald-600 font-medium">FREE</span>
                    ) : (
                      formatCurrency(pricing.delivery_charge)
                    )
                  ) : (
                    'Calculated at checkout'
                  )}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">
                  Taxes ({pricing?.tax_percentage ?? 5}%)
                </span>
                <span>{pricing ? formatCurrency(pricing.tax_amount) : '-'}</span>
              </div>
              <div className="flex justify-between border-t pt-3 text-base font-bold">
                <span>Total Payable</span>
                <span>{formatCurrency(pricing?.total_amount ?? subtotal)}</span>
              </div>

              <Button asChild size="lg" className="w-full gap-2 mt-2" disabled={Boolean(pricingError)}>
                <Link href={user ? '/checkout' : '/login?next=/checkout'}>
                  {user ? 'Proceed to Checkout' : 'Sign In to Checkout'}
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
