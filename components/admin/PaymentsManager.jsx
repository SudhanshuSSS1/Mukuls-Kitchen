'use client';

import { useState } from 'react';
import { format } from 'date-fns';
import { Download, RotateCcw } from 'lucide-react';
import { toast } from 'sonner';
import { recordRefundAction, markCodPaymentPaidAction } from '@/actions/admin';
import { formatCurrency } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';

export function PaymentsManager({ initialPayments = [], initialRefunds = [] }) {
  const [payments, setPayments] = useState(initialPayments);
  const [refunds] = useState(initialRefunds);
  const [filter, setFilter] = useState('all');
  const [refundTarget, setRefundTarget] = useState(null);
  const [refundAmount, setRefundAmount] = useState('');
  const [refundReason, setRefundReason] = useState('');

  const filtered = payments.filter((p) => {
    if (filter === 'online') return p.payment_method !== 'cod';
    if (filter === 'cod') return p.payment_method === 'cod';
    if (filter === 'failed') return p.status === 'failed';
    return true;
  });

  const handleRefund = async (e) => {
    e.preventDefault();
    try {
      await recordRefundAction({
        paymentId: refundTarget.id,
        orderId: refundTarget.order_id,
        amount: Number(refundAmount),
        reason: refundReason,
      });
      toast.success('Refund recorded');
      setRefundTarget(null);
      window.location.reload();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleMarkCod = async (p) => {
    try {
      await markCodPaymentPaidAction({ orderId: p.order_id });
      setPayments((prev) =>
        prev.map((item) => (item.id === p.id ? { ...item, status: 'captured' } : item))
      );
      toast.success('COD marked as paid');
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2">
          {[
            ['all', 'All'],
            ['online', 'Online (Razorpay)'],
            ['cod', 'Cash on Delivery'],
            ['failed', 'Failed'],
          ].map(([k, label]) => (
            <Button
              key={k}
              size="sm"
              variant={filter === k ? 'default' : 'outline'}
              onClick={() => setFilter(k)}
            >
              {label}
            </Button>
          ))}
        </div>

        <Button asChild variant="outline" size="sm" className="gap-2">
          <a href="/api/admin/reports/export?type=payments">
            <Download className="h-4 w-4" /> Export Payments CSV
          </a>
        </Button>
      </div>

      <Card>
        <CardContent className="p-0 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b bg-muted/40 text-left text-xs uppercase text-muted-foreground">
              <tr>
                <th className="p-3.5">Date</th>
                <th className="p-3.5">Order</th>
                <th className="p-3.5">Method</th>
                <th className="p-3.5">Transaction Ref</th>
                <th className="p-3.5">Amount</th>
                <th className="p-3.5">Status</th>
                <th className="p-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {filtered.map((p) => (
                <tr key={p.id}>
                  <td className="p-3.5 text-xs text-muted-foreground">
                    {format(new Date(p.created_at), 'dd MMM, hh:mm a')}
                  </td>
                  <td className="p-3.5">
                    <p className="font-semibold">{p.order?.order_number}</p>
                    <p className="text-xs text-muted-foreground">{p.order?.customer_name}</p>
                  </td>
                  <td className="p-3.5 uppercase text-xs font-medium">{p.payment_method}</td>
                  <td className="p-3.5 font-mono text-xs">
                    {p.provider_payment_id || p.provider_order_id || 'COD'}
                  </td>
                  <td className="p-3.5 font-semibold">{formatCurrency(p.amount)}</td>
                  <td className="p-3.5">
                    <Badge
                      variant={
                        p.status === 'captured'
                          ? 'success'
                          : p.status === 'failed'
                          ? 'destructive'
                          : 'warning'
                      }
                    >
                      {p.status}
                    </Badge>
                  </td>
                  <td className="p-3.5 text-right space-x-2">
                    {p.payment_method === 'cod' && p.status === 'pending' && (
                      <Button size="sm" variant="outline" onClick={() => handleMarkCod(p)}>
                        Mark Collected
                      </Button>
                    )}
                    {p.status === 'captured' && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          setRefundTarget(p);
                          setRefundAmount(String(p.amount));
                          setRefundReason('');
                        }}
                      >
                        <RotateCcw className="h-3.5 w-3.5 mr-1" /> Refund
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-muted-foreground">
                    No payment records match the filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </CardContent>
      </Card>

      {refunds.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Refunds History</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {refunds.map((r) => (
              <div key={r.id} className="flex items-center justify-between rounded-lg border p-3">
                <div>
                  <p className="font-semibold">{r.order?.order_number}</p>
                  <p className="text-xs text-muted-foreground">{r.reason}</p>
                </div>
                <div className="text-right">
                  <p className="font-bold text-rose-600">-{formatCurrency(r.amount)}</p>
                  <Badge variant="secondary">{r.status}</Badge>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      <Dialog open={Boolean(refundTarget)} onOpenChange={() => setRefundTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Record Refund</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleRefund} className="space-y-3">
            <div className="space-y-1">
              <Label>Refund Amount (INR)</Label>
              <Input
                required
                type="number"
                step="0.01"
                max={refundTarget?.amount}
                value={refundAmount}
                onChange={(e) => setRefundAmount(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label>Reason</Label>
              <Input
                required
                placeholder="e.g. Cancelled order refund"
                value={refundReason}
                onChange={(e) => setRefundReason(e.target.value)}
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setRefundTarget(null)}>Cancel</Button>
              <Button type="submit" variant="destructive">Confirm Refund</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
