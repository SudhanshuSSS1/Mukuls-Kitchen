'use client';

import { useEffect, useState } from 'react';
import { format } from 'date-fns';
import { Search, Eye, Bike, CheckCircle2, XCircle, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { createClient } from '@/lib/supabase/client';
import {
  updateOrderStatusAction,
  assignDeliveryPartnerAction,
  markCodPaymentPaidAction,
} from '@/actions/admin';
import {
  formatCurrency,
  ORDER_STATUS_LABELS,
  ORDER_STATUS_COLORS,
  PAYMENT_STATUS_COLORS,
  VALID_ORDER_TRANSITIONS,
} from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';

export function OrdersManager({ initialOrders = [], partners = [] }) {
  const [orders, setOrders] = useState(initialOrders);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [dateFilter, setDateFilter] = useState('');
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [rejectOrder, setRejectOrder] = useState(null);
  const [rejectReason, setRejectReason] = useState('');
  const [busyId, setBusyId] = useState(null);
  const supabase = createClient();

  // Live Realtime updates for incoming orders
  useEffect(() => {
    if (!supabase) return;
    const channel = supabase
      .channel('admin-orders-live')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'orders' },
        () => {
          window.location.reload();
        }
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [supabase]);

  const handleStatusChange = async (orderId, newStatus, rejectionReason = null) => {
    setBusyId(orderId);
    try {
      const updated = await updateOrderStatusAction({
        orderId,
        newStatus,
        rejectionReason,
      });
      setOrders((prev) =>
        prev.map((o) => (o.id === orderId ? { ...o, ...updated } : o))
      );
      if (selectedOrder?.id === orderId) {
        setSelectedOrder((prev) => ({ ...prev, ...updated }));
      }
      toast.success(`Order updated to ${ORDER_STATUS_LABELS[newStatus] || newStatus}`);
      setRejectOrder(null);
      setRejectReason('');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusyId(null);
    }
  };

  const handleAssignPartner = async (orderId, partnerId) => {
    setBusyId(orderId);
    try {
      await assignDeliveryPartnerAction({ orderId, partnerId });
      setOrders((prev) =>
        prev.map((o) => (o.id === orderId ? { ...o, delivery_partner_id: partnerId } : o))
      );
      toast.success('Delivery partner assigned');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusyId(null);
    }
  };

  const handleMarkCodPaid = async (orderId) => {
    setBusyId(orderId);
    try {
      await markCodPaymentPaidAction({ orderId });
      setOrders((prev) =>
        prev.map((o) => (o.id === orderId ? { ...o, payment_status: 'paid' } : o))
      );
      toast.success('COD payment marked as collected');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusyId(null);
    }
  };

  const filtered = orders.filter((o) => {
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      o.order_number.toLowerCase().includes(q) ||
      (o.customer_phone || '').toLowerCase().includes(q) ||
      (o.customer_name || '').toLowerCase().includes(q);
    const matchesStatus = statusFilter === 'all' || o.status === statusFilter;
    const matchesDate =
      !dateFilter || o.created_at.slice(0, 10) === dateFilter;
    return matchesSearch && matchesStatus && matchesDate;
  });

  return (
    <div className="space-y-5">
      {/* Filters */}
      <div className="flex flex-col gap-3 md:flex-row md:items-center">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search order ID, mobile, customer..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-full md:w-48">
            <SelectValue placeholder="Filter status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Statuses</SelectItem>
            {Object.entries(ORDER_STATUS_LABELS).map(([k, label]) => (
              <SelectItem key={k} value={k}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Input
          type="date"
          value={dateFilter}
          onChange={(e) => setDateFilter(e.target.value)}
          className="w-full md:w-44"
        />
      </div>

      {/* Orders List */}
      <div className="space-y-3">
        {filtered.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center text-sm text-muted-foreground">
              No matching orders found.
            </CardContent>
          </Card>
        ) : (
          filtered.map((order) => {
            const nextStatuses = (VALID_ORDER_TRANSITIONS[order.status] || []).filter(
              (s) => s !== 'rejected'
            );
            return (
              <Card key={order.id}>
                <CardContent className="p-4">
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-base">{order.order_number}</span>
                        <Badge className={ORDER_STATUS_COLORS[order.status] || ''}>
                          {ORDER_STATUS_LABELS[order.status] || order.status}
                        </Badge>
                        <Badge className={PAYMENT_STATUS_COLORS[order.payment_status] || ''}>
                          {order.payment_method.toUpperCase()} • {order.payment_status}
                        </Badge>
                        <Badge variant="outline" className="capitalize">
                          {order.order_type}
                        </Badge>
                      </div>
                      <p className="text-sm text-muted-foreground">
                        {order.customer_name} ({order.customer_phone}) •{' '}
                        {format(new Date(order.created_at), 'dd MMM yyyy, hh:mm a')}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {(order.items || []).map((i) => `${i.quantity}× ${i.product_name}`).join(', ')}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <span className="mr-2 text-base font-bold">
                        {formatCurrency(order.total_amount)}
                      </span>

                      {order.status === 'placed' && (
                        <>
                          <Button
                            size="sm"
                            disabled={busyId === order.id}
                            onClick={() => handleStatusChange(order.id, 'accepted')}
                          >
                            {busyId === order.id ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <CheckCircle2 className="h-3.5 w-3.5" />
                            )}
                            Accept
                          </Button>
                          <Button
                            size="sm"
                            variant="destructive"
                            disabled={busyId === order.id}
                            onClick={() => setRejectOrder(order)}
                          >
                            <XCircle className="h-3.5 w-3.5" /> Reject
                          </Button>
                        </>
                      )}

                      {order.status !== 'placed' && nextStatuses.length > 0 && (
                        <Select
                          value=""
                          onValueChange={(val) => handleStatusChange(order.id, val)}
                        >
                          <SelectTrigger className="h-8 w-44 text-xs">
                            <SelectValue placeholder="Update Status..." />
                          </SelectTrigger>
                          <SelectContent>
                            {nextStatuses.map((s) => (
                              <SelectItem key={s} value={s}>
                                Mark {ORDER_STATUS_LABELS[s]}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      )}

                      {order.order_type === 'delivery' &&
                        !['delivered', 'cancelled', 'rejected'].includes(order.status) && (
                          <Select
                            value={order.delivery_partner_id || ''}
                            onValueChange={(pid) => handleAssignPartner(order.id, pid)}
                          >
                            <SelectTrigger className="h-8 w-44 text-xs">
                              <Bike className="h-3.5 w-3.5 mr-1 shrink-0" />
                              <SelectValue placeholder="Assign Rider" />
                            </SelectTrigger>
                            <SelectContent>
                              {partners
                                .filter((p) => p.is_active)
                                .map((p) => (
                                  <SelectItem key={p.id} value={p.id}>
                                    {p.profile?.full_name || 'Rider'} ({p.vehicle_type})
                                  </SelectItem>
                                ))}
                            </SelectContent>
                          </Select>
                        )}

                      {order.payment_method === 'cod' && order.payment_status === 'pending' && (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={busyId === order.id}
                          onClick={() => handleMarkCodPaid(order.id)}
                        >
                          Mark COD Paid
                        </Button>
                      )}

                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setSelectedOrder(order)}
                      >
                        <Eye className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })
        )}
      </div>

      {/* Order Detail Modal */}
      <Dialog open={Boolean(selectedOrder)} onOpenChange={() => setSelectedOrder(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Order {selectedOrder?.order_number}</DialogTitle>
          </DialogHeader>
          {selectedOrder && (
            <div className="space-y-4 text-sm">
              <div className="rounded-lg bg-muted/50 p-3 space-y-1">
                <p><strong>Customer:</strong> {selectedOrder.customer_name}</p>
                <p><strong>Mobile:</strong> {selectedOrder.customer_phone}</p>
                <p><strong>Order Type:</strong> {selectedOrder.order_type}</p>
                {selectedOrder.delivery_address && (
                  <p>
                    <strong>Address:</strong> {selectedOrder.delivery_address.address_line},{' '}
                    {selectedOrder.delivery_address.landmark && `${selectedOrder.delivery_address.landmark}, `}
                    {selectedOrder.delivery_address.city} - {selectedOrder.delivery_address.pincode}
                  </p>
                )}
                {selectedOrder.delivery_instructions && (
                  <p><strong>Instructions:</strong> {selectedOrder.delivery_instructions}</p>
                )}
              </div>

              <div className="space-y-2">
                <p className="font-semibold">Items</p>
                {(selectedOrder.items || []).map((item) => (
                  <div key={item.id} className="flex justify-between border-b pb-1.5">
                    <div>
                      <p className="font-medium">
                        {item.quantity} × {item.product_name}
                        {item.variant_name && ` (${item.variant_name})`}
                      </p>
                      {Array.isArray(item.customizations) && item.customizations.length > 0 && (
                        <p className="text-xs text-muted-foreground">
                          {item.customizations.map((c) => c.option_name).join(', ')}
                        </p>
                      )}
                    </div>
                    <span className="font-medium">{formatCurrency(item.total_price)}</span>
                  </div>
                ))}
              </div>

              <div className="space-y-1 border-t pt-2">
                <div className="flex justify-between">
                  <span>Subtotal</span>
                  <span>{formatCurrency(selectedOrder.subtotal)}</span>
                </div>
                {Number(selectedOrder.discount_amount) > 0 && (
                  <div className="flex justify-between text-emerald-600">
                    <span>Discount ({selectedOrder.coupon_code})</span>
                    <span>-{formatCurrency(selectedOrder.discount_amount)}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span>Delivery Charge</span>
                  <span>{formatCurrency(selectedOrder.delivery_charge)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Taxes</span>
                  <span>{formatCurrency(selectedOrder.tax_amount)}</span>
                </div>
                <div className="flex justify-between font-bold text-base pt-1 border-t">
                  <span>Total</span>
                  <span>{formatCurrency(selectedOrder.total_amount)}</span>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Reject Reason Modal */}
      <Dialog open={Boolean(rejectOrder)} onOpenChange={() => setRejectOrder(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reject Order {rejectOrder?.order_number}</DialogTitle>
          </DialogHeader>
          <div className="space-y-2">
            <Input
              placeholder="Reason for rejection (e.g. Ingredients out of stock)"
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRejectOrder(null)}>Cancel</Button>
            <Button
              variant="destructive"
              onClick={() =>
                handleStatusChange(rejectOrder.id, 'rejected', rejectReason || 'Kitchen unable to fulfill order')
              }
            >
              Confirm Rejection
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
