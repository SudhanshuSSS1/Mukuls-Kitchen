'use client';

import { useEffect, useState } from 'react';
import {
  Phone,
  MapPin,
  Navigation,
  CheckCircle2,
  PackageCheck,
  Truck,
  XCircle,
  Loader2,
  Banknote,
} from 'lucide-react';
import { toast } from 'sonner';
import { createClient } from '@/lib/supabase/client';
import {
  togglePartnerAvailabilityAction,
  updateDeliveryStatusAction,
} from '@/actions/delivery';
import { formatCurrency, getGoogleMapsUrl, DELIVERY_STATUS_LABELS } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';

const NEXT_ACTION = {
  assigned: { next: 'accepted', label: 'Accept Delivery', icon: CheckCircle2 },
  accepted: { next: 'picked_up', label: 'Mark Picked Up from Kitchen', icon: PackageCheck },
  picked_up: { next: 'out_for_delivery', label: 'Start Out for Delivery', icon: Truck },
  out_for_delivery: { next: 'delivered', label: 'Complete Delivery', icon: CheckCircle2 },
};

export function DeliveryDashboardClient({ partner, initialDeliveries = [] }) {
  const [isAvailable, setIsAvailable] = useState(partner?.is_available ?? true);
  const [deliveries, setDeliveries] = useState(initialDeliveries);
  const [busyId, setBusyId] = useState(null);
  const [completeTarget, setCompleteTarget] = useState(null);
  const [codCollected, setCodCollected] = useState(true);
  const [failTarget, setFailTarget] = useState(null);
  const [failReason, setFailReason] = useState('');
  const supabase = createClient();

  useEffect(() => {
    if (!supabase || !partner?.id) return;
    const channel = supabase
      .channel(`partner-deliveries-${partner.id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'deliveries',
          filter: `delivery_partner_id=eq.${partner.id}`,
        },
        () => {
          window.location.reload();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [supabase, partner?.id]);

  const handleToggleOnline = async (next) => {
    try {
      await togglePartnerAvailabilityAction(next);
      setIsAvailable(next);
      toast.success(next ? 'You are now Online for deliveries' : 'You are now Offline');
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleStep = async (delivery, nextStatus, extra = {}) => {
    setBusyId(delivery.id);
    try {
      const updated = await updateDeliveryStatusAction({
        deliveryId: delivery.id,
        newStatus: nextStatus,
        ...extra,
      });
      setDeliveries((prev) =>
        prev.map((d) => (d.id === delivery.id ? { ...d, ...updated } : d))
      );
      toast.success(`Marked as ${DELIVERY_STATUS_LABELS[nextStatus] || nextStatus}`);
      setCompleteTarget(null);
      setFailTarget(null);
      setFailReason('');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusyId(null);
    }
  };

  const activeDeliveries = deliveries.filter(
    (d) => !['delivered', 'failed'].includes(d.status)
  );

  return (
    <div className="space-y-5">
      {/* Rider Status Card */}
      {partner && (
        <Card>
          <CardContent className="flex items-center justify-between p-4">
            <div>
              <p className="font-semibold text-base">Duty Status</p>
              <p className="text-xs text-muted-foreground">
                {partner.vehicle_type} {partner.vehicle_number && `• ${partner.vehicle_number}`}
              </p>
            </div>
            <div className="flex items-center gap-2.5">
              <span className={`text-sm font-semibold ${isAvailable ? 'text-emerald-600' : 'text-slate-500'}`}>
                {isAvailable ? 'Online' : 'Offline'}
              </span>
              <Switch checked={isAvailable} onCheckedChange={handleToggleOnline} />
            </div>
          </CardContent>
        </Card>
      )}

      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold">Assigned Deliveries ({activeDeliveries.length})</h2>
      </div>

      {activeDeliveries.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-sm text-muted-foreground">
            No active deliveries assigned to your account right now.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {activeDeliveries.map((d) => {
            const o = d.order;
            const action = NEXT_ACTION[d.status];
            const ActionIcon = action?.icon;
            return (
              <Card key={d.id} className="border-2 border-primary/15 shadow-sm">
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-lg">{o?.order_number}</CardTitle>
                    <Badge>{DELIVERY_STATUS_LABELS[d.status] || d.status}</Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4 text-sm">
                  <div className="rounded-xl bg-muted/50 p-3 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-base">{o?.customer_name}</span>
                      <Badge variant={o?.payment_method === 'cod' ? 'warning' : 'success'}>
                        {o?.payment_method === 'cod'
                          ? `Collect COD: ${formatCurrency(o?.total_amount)}`
                          : 'Prepaid Online'}
                      </Badge>
                    </div>
                    {o?.delivery_address && (
                      <p className="flex items-start gap-2 text-muted-foreground">
                        <MapPin className="h-4 w-4 mt-0.5 shrink-0 text-primary" />
                        <span>
                          {o.delivery_address.address_line}
                          {o.delivery_address.landmark ? `, ${o.delivery_address.landmark}` : ''},{' '}
                          {o.delivery_address.city} - {o.delivery_address.pincode}
                        </span>
                      </p>
                    )}
                    {o?.delivery_instructions && (
                      <p className="text-xs italic text-amber-700">
                        Note: {o.delivery_instructions}
                      </p>
                    )}
                  </div>

                  {/* Items list */}
                  <div className="text-xs text-muted-foreground">
                    <strong>Items:</strong>{' '}
                    {(o?.items || []).map((i) => `${i.quantity}× ${i.product_name}`).join(', ')}
                  </div>

                  {/* Large Mobile Quick Action Buttons */}
                  <div className="grid grid-cols-2 gap-2.5">
                    <Button asChild variant="outline" size="lg" className="gap-2">
                      <a href={`tel:${o?.customer_phone}`}>
                        <Phone className="h-4 w-4 text-emerald-600" /> Call Customer
                      </a>
                    </Button>
                    <Button asChild variant="outline" size="lg" className="gap-2">
                      <a
                        href={getGoogleMapsUrl(o?.delivery_address)}
                        target="_blank"
                        rel="noreferrer"
                      >
                        <Navigation className="h-4 w-4 text-blue-600" /> Google Maps
                      </a>
                    </Button>
                  </div>

                  {action && (
                    <Button
                      size="lg"
                      className="w-full h-12 text-base gap-2"
                      disabled={busyId === d.id}
                      onClick={() => {
                        if (action.next === 'delivered' && o?.payment_method === 'cod') {
                          setCodCollected(true);
                          setCompleteTarget(d);
                        } else {
                          handleStep(d, action.next);
                        }
                      }}
                    >
                      {busyId === d.id ? (
                        <Loader2 className="h-5 w-5 animate-spin" />
                      ) : (
                        ActionIcon && <ActionIcon className="h-5 w-5" />
                      )}
                      {action.label}
                    </Button>
                  )}

                  {d.status !== 'assigned' && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="w-full text-rose-600 hover:text-rose-700"
                      onClick={() => setFailTarget(d)}
                    >
                      <XCircle className="h-4 w-4 mr-1" /> Report Delivery Issue / Failed
                    </Button>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* COD Confirmation Modal */}
      <Dialog open={Boolean(completeTarget)} onOpenChange={() => setCompleteTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirm COD Cash Collection</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 text-sm">
            <div className="flex items-center gap-3 rounded-xl bg-amber-50 border border-amber-200 p-4">
              <Banknote className="h-6 w-6 text-amber-700 shrink-0" />
              <div>
                <p className="font-semibold text-amber-900">
                  Collect {formatCurrency(completeTarget?.order?.total_amount)}
                </p>
                <p className="text-xs text-amber-800">
                  Order {completeTarget?.order?.order_number} is Cash on Delivery.
                </p>
              </div>
            </div>
            <label className="flex items-center gap-2.5 cursor-pointer">
              <Checkbox checked={codCollected} onCheckedChange={setCodCollected} />
              <span className="font-medium">I have collected the full COD cash amount</span>
            </label>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCompleteTarget(null)}>Cancel</Button>
            <Button
              onClick={() =>
                handleStep(completeTarget, 'delivered', { codCollected })
              }
            >
              Confirm Delivery
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Failed Delivery Modal */}
      <Dialog open={Boolean(failTarget)} onOpenChange={() => setFailTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Mark Delivery Failed</DialogTitle>
          </DialogHeader>
          <Input
            placeholder="Reason (e.g. Customer unreachable, wrong address)"
            value={failReason}
            onChange={(e) => setFailReason(e.target.value)}
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setFailTarget(null)}>Cancel</Button>
            <Button
              variant="destructive"
              onClick={() =>
                handleStep(failTarget, 'failed', { failureReason: failReason || 'Delivery failed' })
              }
            >
              Submit Failure
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
