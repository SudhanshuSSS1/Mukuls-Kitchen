'use client';

import { useEffect, useState } from 'react';
import { format } from 'date-fns';
import { CheckCircle2, Clock, Bike, Phone, XCircle } from 'lucide-react';
import { toast } from 'sonner';
import { createClient } from '@/lib/supabase/client';
import { cancelOwnOrderAction } from '@/actions/customer';
import { formatCurrency, ORDER_STATUS_COLORS, ORDER_STATUS_LABELS, PAYMENT_STATUS_COLORS } from '@/lib/utils';
import { ReorderButton } from '@/components/store/ReorderButton';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';

const STEPS = [
  { key: 'placed', label: 'Order Placed', tsField: 'placed_at' },
  { key: 'accepted', label: 'Order Accepted', tsField: 'accepted_at' },
  { key: 'preparing', label: 'Food Preparation', tsField: 'preparing_at' },
  { key: 'ready_for_pickup', label: 'Ready for Pickup', tsField: 'ready_at' },
  { key: 'out_for_delivery', label: 'Out for Delivery', tsField: 'out_for_delivery_at' },
  { key: 'delivered', label: 'Delivered', tsField: 'delivered_at' },
];

export function OrderTrackingClient({
  initialOrder,
  partnerInfo = null,
  cancellationAllowedUntil = 'placed',
}) {
  const [order, setOrder] = useState(initialOrder);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelling, setCancelling] = useState(false);
  const supabase = createClient();

  // Supabase Realtime live status updates
  useEffect(() => {
    if (!supabase) return;
    const channel = supabase
      .channel(`order-${order.id}`)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'orders',
          filter: `id=eq.${order.id}`,
        },
        (payload) => {
          setOrder((prev) => ({ ...prev, ...payload.new }));
          toast.info(`Order status: ${ORDER_STATUS_LABELS[payload.new.status] || payload.new.status}`);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [supabase, order.id]);

  const activeIdx = STEPS.findIndex((s) => s.key === order.status);
  const isTerminated = order.status === 'cancelled' || order.status === 'rejected';
  const canCancel =
    cancellationAllowedUntil === 'accepted'
      ? ['placed', 'accepted'].includes(order.status)
      : order.status === 'placed';

  const handleCancel = async () => {
    setCancelling(true);
    try {
      const updated = await cancelOwnOrderAction({
        orderId: order.id,
        reason: cancelReason || 'Cancelled by customer',
      });
      setOrder((prev) => ({ ...prev, ...updated }));
      setCancelOpen(false);
      toast.success('Order cancelled');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setCancelling(false);
    }
  };

  return (
    <div className="container py-8 space-y-6 max-w-4xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl sm:text-3xl font-bold">{order.order_number}</h1>
            <Badge className={ORDER_STATUS_COLORS[order.status] || ''}>
              {ORDER_STATUS_LABELS[order.status] || order.status}
            </Badge>
            <Badge className={PAYMENT_STATUS_COLORS[order.payment_status] || ''}>
              {order.payment_method.toUpperCase()} • {order.payment_status}
            </Badge>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            Placed on {format(new Date(order.created_at), 'dd MMM yyyy, hh:mm a')} • Live updates enabled
          </p>
        </div>

        <div className="flex items-center gap-2">
          <ReorderButton items={order.items} />
          {canCancel && (
            <Button variant="destructive" size="sm" onClick={() => setCancelOpen(true)}>
              Cancel Order
            </Button>
          )}
        </div>
      </div>

      {/* Progress Tracker */}
      <Card>
        <CardHeader>
          <CardTitle>Order Progress</CardTitle>
        </CardHeader>
        <CardContent>
          {isTerminated ? (
            <div className="flex items-center gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-rose-800">
              <XCircle className="h-6 w-6 shrink-0" />
              <div>
                <p className="font-semibold capitalize">Order {order.status}</p>
                <p className="text-sm">
                  {order.cancellation_reason || order.rejection_reason || 'This order is no longer active.'}
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {STEPS.filter((s) =>
                order.order_type === 'pickup' ? s.key !== 'out_for_delivery' : true
              ).map((step, idx) => {
                const completed = activeIdx >= idx;
                const ts = order[step.tsField];
                return (
                  <div key={step.key} className="flex items-start gap-3">
                    <div
                      className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 ${
                        completed
                          ? 'border-primary bg-primary text-white'
                          : 'border-muted-foreground/30 text-muted-foreground'
                      }`}
                    >
                      {completed ? (
                        <CheckCircle2 className="h-4 w-4" />
                      ) : (
                        <Clock className="h-3.5 w-3.5" />
                      )}
                    </div>
                    <div className="flex-1 border-b pb-3 last:border-0">
                      <p className={`font-medium text-sm ${completed ? 'text-foreground' : 'text-muted-foreground'}`}>
                        {step.label}
                      </p>
                      {ts && (
                        <p className="text-xs text-muted-foreground">
                          {format(new Date(ts), 'dd MMM, hh:mm a')}
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Delivery Partner Info (if assigned) */}
      {partnerInfo && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Bike className="h-5 w-5 text-primary" /> Assigned Delivery Partner
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap items-center justify-between gap-3 text-sm">
            <div>
              <p className="font-semibold">{partnerInfo.profile?.full_name || 'Delivery Rider'}</p>
              <p className="text-xs text-muted-foreground">
                {partnerInfo.vehicle_type} {partnerInfo.vehicle_number && `• ${partnerInfo.vehicle_number}`}
              </p>
            </div>
            {partnerInfo.profile?.phone && (
              <Button asChild variant="outline" size="sm" className="gap-1.5">
                <a href={`tel:${partnerInfo.profile.phone}`}>
                  <Phone className="h-3.5 w-3.5" /> Call Rider
                </a>
              </Button>
            )}
          </CardContent>
        </Card>
      )}

      {/* Items & Bill */}
      <Card>
        <CardHeader>
          <CardTitle>Order Summary</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 text-sm">
          <div className="space-y-2 border-b pb-3">
            {(order.items || []).map((item) => (
              <div key={item.id} className="flex justify-between">
                <span>
                  {item.quantity} × {item.product_name}
                  {item.variant_name && ` (${item.variant_name})`}
                </span>
                <span className="font-medium">{formatCurrency(item.total_price)}</span>
              </div>
            ))}
          </div>
          <div className="space-y-1.5">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Subtotal</span>
              <span>{formatCurrency(order.subtotal)}</span>
            </div>
            {Number(order.discount_amount) > 0 && (
              <div className="flex justify-between text-emerald-600">
                <span>Discount ({order.coupon_code})</span>
                <span>-{formatCurrency(order.discount_amount)}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-muted-foreground">Delivery</span>
              <span>{formatCurrency(order.delivery_charge)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Taxes</span>
              <span>{formatCurrency(order.tax_amount)}</span>
            </div>
            <div className="flex justify-between border-t pt-2 font-bold text-base">
              <span>Total</span>
              <span>{formatCurrency(order.total_amount)}</span>
            </div>
          </div>
        </CardContent>
      </Card>

      <Dialog open={cancelOpen} onOpenChange={setCancelOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Cancel Order {order.order_number}?</DialogTitle>
          </DialogHeader>
          <Input
            placeholder="Reason for cancellation (optional)"
            value={cancelReason}
            onChange={(e) => setCancelReason(e.target.value)}
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setCancelOpen(false)}>Keep Order</Button>
            <Button variant="destructive" disabled={cancelling} onClick={handleCancel}>
              Confirm Cancel
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
