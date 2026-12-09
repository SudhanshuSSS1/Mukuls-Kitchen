'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  MapPin,
  Store,
  Truck,
  CreditCard,
  Smartphone,
  Banknote,
  Plus,
  Loader2,
  ShieldCheck,
} from 'lucide-react';
import { toast } from 'sonner';
import { createClient } from '@/lib/supabase/client';
import { useAuth } from '@/components/shared/AuthProvider';
import { useCart } from '@/components/shared/CartProvider';
import { upsertAddressAction } from '@/actions/customer';
import { formatCurrency } from '@/lib/utils';
import { EmptyState } from '@/components/shared/EmptyState';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';

function loadRazorpayScript() {
  return new Promise((resolve) => {
    if (typeof window !== 'undefined' && window.Razorpay) {
      resolve(true);
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export default function CheckoutPage() {
  const router = useRouter();
  const { user, profile } = useAuth();
  const { items, couponCode, clearCart } = useCart();
  const supabase = createClient();
  const idempotencyKeyRef = useRef(
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2)}`
  );

  const [addresses, setAddresses] = useState([]);
  const [selectedAddressId, setSelectedAddressId] = useState('');
  const [orderType, setOrderType] = useState('delivery');
  const [paymentMethod, setPaymentMethod] = useState('cod');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [instructions, setInstructions] = useState('');
  const [pricing, setPricing] = useState(null);
  const [pricingError, setPricingError] = useState('');
  const [placing, setPlacing] = useState(false);

  // Add Address Modal
  const [addrModalOpen, setAddrModalOpen] = useState(false);
  const [newAddr, setNewAddr] = useState({
    label: 'Home',
    recipient_name: '',
    phone: '',
    address_line: '',
    landmark: '',
    city: 'Bengaluru',
    pincode: '',
    delivery_instructions: '',
    is_default: true,
  });

  useEffect(() => {
    if (profile) {
      setCustomerName((prev) => prev || profile.full_name || '');
      setCustomerPhone((prev) => prev || profile.phone || '');
    }
  }, [profile]);

  const loadAddresses = useCallback(async () => {
    if (!supabase || !user?.id) return;
    const { data } = await supabase
      .from('addresses')
      .select('*')
      .eq('user_id', user.id)
      .order('is_default', { ascending: false });
    const list = data || [];
    setAddresses(list);
    if (list.length > 0 && !selectedAddressId) {
      setSelectedAddressId(list[0].id);
    }
  }, [supabase, user?.id, selectedAddressId]);

  useEffect(() => {
    loadAddresses();
  }, [loadAddresses]);

  const selectedAddress = addresses.find((a) => a.id === selectedAddressId) || null;

  const refreshPricing = useCallback(async () => {
    if (items.length === 0) return;
    setPricingError('');
    try {
      const res = await fetch('/api/coupons/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          order_type: orderType,
          coupon_code: couponCode,
          delivery_pincode: orderType === 'delivery' ? selectedAddress?.pincode || '' : '',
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
      } else {
        setPricing(data.pricing);
      }
    } catch {
      setPricingError('Unable to verify order totals.');
    }
  }, [items, orderType, couponCode, selectedAddress?.pincode]);

  useEffect(() => {
    refreshPricing();
  }, [refreshPricing]);

  const handleSaveAddress = async (e) => {
    e.preventDefault();
    try {
      const saved = await upsertAddressAction(newAddr);
      toast.success('Address saved');
      setAddrModalOpen(false);
      await loadAddresses();
      setSelectedAddressId(saved.id);
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handlePlaceOrder = async () => {
    if (orderType === 'delivery' && !selectedAddress) {
      toast.error('Please select or add a delivery address.');
      return;
    }
    if (!customerName.trim() || !customerPhone.trim()) {
      toast.error('Please enter your name and mobile number.');
      return;
    }

    setPlacing(true);
    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          order_type: orderType,
          payment_method: paymentMethod,
          customer_name: customerName.trim(),
          customer_phone: customerPhone.trim(),
          delivery_address:
            orderType === 'delivery'
              ? {
                  address_line: selectedAddress.address_line,
                  landmark: selectedAddress.landmark || '',
                  city: selectedAddress.city,
                  pincode: selectedAddress.pincode,
                }
              : null,
          delivery_instructions: instructions.trim() || null,
          coupon_code: couponCode || null,
          idempotency_key: idempotencyKeyRef.current,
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
        toast.error(data.error || 'Could not place order.');
        return;
      }

      const { order, razorpay } = data;

      // Cash on Delivery flow
      if (!razorpay) {
        await clearCart();
        toast.success(`Order ${order.order_number} placed!`);
        router.push(`/orders/${order.id}`);
        return;
      }

      // Razorpay online payment flow
      const loaded = await loadRazorpayScript();
      if (!loaded) {
        toast.error('Failed to load Razorpay payment gateway. Check your internet connection.');
        return;
      }

      const options = {
        key: razorpay.keyId,
        amount: razorpay.amount,
        currency: razorpay.currency,
        name: 'Mukuls Kitchen',
        description: `Order ${order.order_number}`,
        order_id: razorpay.orderId,
        prefill: {
          name: customerName,
          contact: customerPhone,
          email: user?.email || '',
        },
        handler: async (response) => {
          const verifyRes = await fetch('/api/payments/razorpay/verify', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              orderId: order.id,
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
            }),
          });
          if (verifyRes.ok) {
            await clearCart();
            toast.success('Payment verified & order confirmed!');
            router.push(`/orders/${order.id}`);
          } else {
            toast.error('Payment signature verification failed.');
            router.push(`/orders/${order.id}`);
          }
        },
        modal: {
          ondismiss: async () => {
            await fetch('/api/payments/razorpay/failed', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                orderId: order.id,
                reason: 'Customer closed payment modal',
              }),
            });
            toast.warning('Payment was cancelled. Order remains unpaid.');
          },
        },
      };

      const rzp = new window.Razorpay(options);
      rzp.on('payment.failed', async (resp) => {
        await fetch('/api/payments/razorpay/failed', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            orderId: order.id,
            reason: resp.error?.description || 'Payment failed',
          }),
        });
        toast.error(resp.error?.description || 'Payment failed.');
      });
      rzp.open();
    } finally {
      setPlacing(false);
    }
  };

  if (items.length === 0) {
    return (
      <div className="container py-12">
        <EmptyState
          title="Your cart is empty"
          description="Add dishes to your cart before proceeding to checkout."
          actionHref="/menu"
          actionLabel="Explore Menu"
        />
      </div>
    );
  }

  return (
    <div className="container py-8 space-y-6">
      <h1 className="text-3xl font-bold tracking-tight">Checkout</h1>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-6">
          {/* Delivery vs Pickup */}
          <Card>
            <CardHeader>
              <CardTitle>1. Fulfillment Option</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setOrderType('delivery')}
                className={`flex items-center gap-3 rounded-xl border p-4 text-left transition-all ${
                  orderType === 'delivery' ? 'border-primary bg-primary/5 ring-1 ring-primary' : ''
                }`}
              >
                <Truck className="h-5 w-5 text-primary" />
                <div>
                  <p className="font-semibold text-sm">Doorstep Delivery</p>
                  <p className="text-xs text-muted-foreground">Delivered hot to your address</p>
                </div>
              </button>
              <button
                type="button"
                onClick={() => setOrderType('pickup')}
                className={`flex items-center gap-3 rounded-xl border p-4 text-left transition-all ${
                  orderType === 'pickup' ? 'border-primary bg-primary/5 ring-1 ring-primary' : ''
                }`}
              >
                <Store className="h-5 w-5 text-primary" />
                <div>
                  <p className="font-semibold text-sm">Kitchen Pickup</p>
                  <p className="text-xs text-muted-foreground">Collect directly & save delivery</p>
                </div>
              </button>
            </CardContent>
          </Card>

          {/* Customer Contact */}
          <Card>
            <CardHeader>
              <CardTitle>2. Contact Details</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Customer Name</Label>
                <Input value={customerName} onChange={(e) => setCustomerName(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label>Mobile Number</Label>
                <Input value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label>Cooking / Delivery Instructions (Optional)</Label>
                <Textarea
                  rows={2}
                  placeholder="Ring doorbell once, extra tissues, less spicy..."
                  value={instructions}
                  onChange={(e) => setInstructions(e.target.value)}
                />
              </div>
            </CardContent>
          </Card>

          {/* Delivery Address */}
          {orderType === 'delivery' && (
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle>3. Delivery Address</CardTitle>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setNewAddr((prev) => ({
                      ...prev,
                      recipient_name: customerName,
                      phone: customerPhone,
                    }));
                    setAddrModalOpen(true);
                  }}
                >
                  <Plus className="h-4 w-4 mr-1" /> Add New Address
                </Button>
              </CardHeader>
              <CardContent className="space-y-3">
                {addresses.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    No saved addresses yet. Add a delivery address to continue.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {addresses.map((addr) => (
                      <button
                        key={addr.id}
                        type="button"
                        onClick={() => setSelectedAddressId(addr.id)}
                        className={`rounded-xl border p-3.5 text-left text-sm transition-all ${
                          selectedAddressId === addr.id
                            ? 'border-primary bg-primary/5 ring-1 ring-primary'
                            : 'hover:border-primary/40'
                        }`}
                      >
                        <div className="flex items-center gap-1.5 font-semibold">
                          <MapPin className="h-4 w-4 text-primary" />
                          <span>{addr.label}</span>
                        </div>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {addr.address_line}
                          {addr.landmark ? `, ${addr.landmark}` : ''}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {addr.city} - {addr.pincode}
                        </p>
                      </button>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* Payment Method */}
          <Card>
            <CardHeader>
              <CardTitle>{orderType === 'delivery' ? '4.' : '3.'} Payment Method</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {[
                { id: 'upi', label: 'UPI (Razorpay)', sub: 'GPay, PhonePe, Paytm, BHIM', icon: Smartphone },
                { id: 'debit_card', label: 'Debit Card (Razorpay)', sub: 'Visa, Mastercard, RuPay', icon: CreditCard },
                { id: 'credit_card', label: 'Credit Card (Razorpay)', sub: 'All major credit cards', icon: CreditCard },
                { id: 'cod', label: 'Cash on Delivery / Pickup', sub: 'Pay upon receiving order', icon: Banknote },
              ].map((m) => {
                const Icon = m.icon;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setPaymentMethod(m.id)}
                    className={`flex items-center gap-3 rounded-xl border p-3.5 text-left transition-all ${
                      paymentMethod === m.id ? 'border-primary bg-primary/5 ring-1 ring-primary' : ''
                    }`}
                  >
                    <Icon className="h-5 w-5 text-primary shrink-0" />
                    <div>
                      <p className="font-semibold text-sm">{m.label}</p>
                      <p className="text-xs text-muted-foreground">{m.sub}</p>
                    </div>
                  </button>
                );
              })}
            </CardContent>
          </Card>
        </div>

        {/* Order Summary */}
        <div>
          <Card className="sticky top-24">
            <CardHeader>
              <CardTitle>Order Summary</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-sm">
              <div className="space-y-2 max-h-56 overflow-y-auto border-b pb-3">
                {items.map((item) => (
                  <div key={item.id} className="flex justify-between gap-2">
                    <span className="text-muted-foreground">
                      {item.quantity} × {item.product_name}
                      {item.variant_name ? ` (${item.variant_name})` : ''}
                    </span>
                    <span className="font-medium shrink-0">
                      {formatCurrency(item.unit_price * item.quantity)}
                    </span>
                  </div>
                ))}
              </div>

              {pricingError && (
                <p className="rounded-lg bg-rose-50 border border-rose-200 p-2.5 text-xs text-rose-700">
                  {pricingError}
                </p>
              )}

              {pricing && (
                <div className="space-y-1.5">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Subtotal</span>
                    <span>{formatCurrency(pricing.subtotal)}</span>
                  </div>
                  {Number(pricing.discount_amount) > 0 && (
                    <div className="flex justify-between text-emerald-600">
                      <span>Discount ({couponCode})</span>
                      <span>-{formatCurrency(pricing.discount_amount)}</span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Delivery Fee</span>
                    <span>
                      {Number(pricing.delivery_charge) === 0
                        ? 'FREE'
                        : formatCurrency(pricing.delivery_charge)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Taxes ({pricing.tax_percentage}%)</span>
                    <span>{formatCurrency(pricing.tax_amount)}</span>
                  </div>
                  <div className="flex justify-between border-t pt-3 text-base font-bold">
                    <span>Grand Total</span>
                    <span className="text-primary">{formatCurrency(pricing.total_amount)}</span>
                  </div>
                </div>
              )}

              <Button
                size="lg"
                className="w-full gap-2"
                disabled={placing || Boolean(pricingError)}
                onClick={handlePlaceOrder}
              >
                {placing && <Loader2 className="h-4 w-4 animate-spin" />}
                {paymentMethod === 'cod' ? 'Confirm & Place Order' : 'Pay & Place Order'}
              </Button>

              <p className="flex items-center justify-center gap-1.5 text-[11px] text-muted-foreground">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                Prices and coupons are verified securely on the server
              </p>
              <div className="text-center">
                <Link href="/cart" className="text-xs text-primary hover:underline">
                  ← Edit Cart Items
                </Link>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* New Address Modal */}
      <Dialog open={addrModalOpen} onOpenChange={setAddrModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Delivery Address</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSaveAddress} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Label (Home, Work)</Label>
                <Input required value={newAddr.label} onChange={(e) => setNewAddr({ ...newAddr, label: e.target.value })} />
              </div>
              <div className="space-y-1">
                <Label>Recipient Name</Label>
                <Input required value={newAddr.recipient_name} onChange={(e) => setNewAddr({ ...newAddr, recipient_name: e.target.value })} />
              </div>
              <div className="space-y-1">
                <Label>Mobile</Label>
                <Input required value={newAddr.phone} onChange={(e) => setNewAddr({ ...newAddr, phone: e.target.value })} />
              </div>
              <div className="space-y-1">
                <Label>Pincode</Label>
                <Input required value={newAddr.pincode} onChange={(e) => setNewAddr({ ...newAddr, pincode: e.target.value })} />
              </div>
            </div>
            <div className="space-y-1">
              <Label>Full Street Address</Label>
              <Input required value={newAddr.address_line} onChange={(e) => setNewAddr({ ...newAddr, address_line: e.target.value })} />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Landmark (Optional)</Label>
                <Input value={newAddr.landmark} onChange={(e) => setNewAddr({ ...newAddr, landmark: e.target.value })} />
              </div>
              <div className="space-y-1">
                <Label>City</Label>
                <Input required value={newAddr.city} onChange={(e) => setNewAddr({ ...newAddr, city: e.target.value })} />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setAddrModalOpen(false)}>Cancel</Button>
              <Button type="submit">Save Address</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
