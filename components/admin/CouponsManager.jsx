'use client';

import { useState } from 'react';
import { Plus, Pencil, Trash2, TicketPercent, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { upsertCouponAction, deleteCouponAction } from '@/actions/admin';
import { formatCurrency } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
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

const EMPTY = {
  id: null,
  code: '',
  description: '',
  discount_type: 'percentage',
  discount_value: 15,
  min_order_value: 200,
  max_discount: 100,
  starts_at: '',
  expires_at: '',
  usage_limit: '',
  per_customer_limit: 1,
  is_active: true,
};

export function CouponsManager({ initialCoupons = [] }) {
  const [coupons, setCoupons] = useState(initialCoupons);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const saved = await upsertCouponAction({
        ...form,
        max_discount: form.max_discount === '' ? null : Number(form.max_discount),
        usage_limit: form.usage_limit === '' ? null : Number(form.usage_limit),
      });
      if (form.id) {
        setCoupons((prev) => prev.map((c) => (c.id === saved.id ? saved : c)));
      } else {
        setCoupons((prev) => [saved, ...prev]);
      }
      toast.success('Coupon saved');
      setOpen(false);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    try {
      await deleteCouponAction(id);
      setCoupons((prev) => prev.filter((c) => c.id !== id));
      toast.success('Coupon deleted');
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          Create promotional discount codes validated server-side at checkout.
        </p>
        <Button
          onClick={() => {
            setForm(EMPTY);
            setOpen(true);
          }}
          className="gap-2"
        >
          <Plus className="h-4 w-4" /> Create Coupon
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {coupons.map((c) => (
          <Card key={c.id}>
            <CardContent className="p-4 space-y-3">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-2">
                  <TicketPercent className="h-5 w-5 text-primary" />
                  <span className="font-mono text-base font-bold">{c.code}</span>
                </div>
                <Badge variant={c.is_active ? 'success' : 'secondary'}>
                  {c.is_active ? 'Active' : 'Disabled'}
                </Badge>
              </div>
              <p className="text-xs text-muted-foreground">{c.description || 'Promotional offer'}</p>
              <div className="rounded-lg bg-muted/40 p-2.5 text-xs space-y-1">
                <p>
                  Discount:{' '}
                  <strong>
                    {c.discount_type === 'percentage'
                      ? `${c.discount_value}%`
                      : formatCurrency(c.discount_value)}
                  </strong>
                  {c.max_discount ? ` (Up to ${formatCurrency(c.max_discount)})` : ''}
                </p>
                <p>Min Order: <strong>{formatCurrency(c.min_order_value)}</strong></p>
                <p>
                  Used: <strong>{c.times_used}</strong>
                  {c.usage_limit ? ` / ${c.usage_limit}` : ' (Unlimited)'} • Limit/user: {c.per_customer_limit}
                </p>
              </div>
              <div className="flex justify-end gap-1">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setForm({
                      id: c.id,
                      code: c.code,
                      description: c.description || '',
                      discount_type: c.discount_type,
                      discount_value: c.discount_value,
                      min_order_value: c.min_order_value,
                      max_discount: c.max_discount ?? '',
                      starts_at: c.starts_at ? c.starts_at.slice(0, 16) : '',
                      expires_at: c.expires_at ? c.expires_at.slice(0, 16) : '',
                      usage_limit: c.usage_limit ?? '',
                      per_customer_limit: c.per_customer_limit,
                      is_active: c.is_active,
                    });
                    setOpen(true);
                  }}
                >
                  <Pencil className="h-3.5 w-3.5 mr-1" /> Edit
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  className="text-rose-600"
                  onClick={() => handleDelete(c.id)}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{form.id ? 'Edit Coupon' : 'Create Coupon'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Coupon Code</Label>
                <Input
                  required
                  value={form.code}
                  onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
                />
              </div>
              <div className="space-y-1">
                <Label>Discount Type</Label>
                <Select
                  value={form.discount_type}
                  onValueChange={(v) => setForm({ ...form, discount_type: v })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="percentage">Percentage (%)</SelectItem>
                    <SelectItem value="fixed">Fixed Amount (₹)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label>Discount Value</Label>
                <Input
                  required
                  type="number"
                  step="0.01"
                  value={form.discount_value}
                  onChange={(e) => setForm({ ...form, discount_value: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Min Order Value (₹)</Label>
                <Input
                  type="number"
                  value={form.min_order_value}
                  onChange={(e) => setForm({ ...form, min_order_value: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Max Discount Cap (₹)</Label>
                <Input
                  type="number"
                  value={form.max_discount}
                  onChange={(e) => setForm({ ...form, max_discount: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Per-Customer Limit</Label>
                <Input
                  type="number"
                  value={form.per_customer_limit}
                  onChange={(e) => setForm({ ...form, per_customer_limit: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Total Usage Limit</Label>
                <Input
                  type="number"
                  placeholder="Unlimited"
                  value={form.usage_limit}
                  onChange={(e) => setForm({ ...form, usage_limit: e.target.value })}
                />
              </div>
              <div className="flex items-end pb-2">
                <label className="flex items-center gap-2 text-sm">
                  <Switch
                    checked={form.is_active}
                    onCheckedChange={(v) => setForm({ ...form, is_active: v })}
                  />
                  <span>Active</span>
                </label>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Starts At (Optional)</Label>
                <Input
                  type="datetime-local"
                  value={form.starts_at}
                  onChange={(e) => setForm({ ...form, starts_at: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Expires At (Optional)</Label>
                <Input
                  type="datetime-local"
                  value={form.expires_at}
                  onChange={(e) => setForm({ ...form, expires_at: e.target.value })}
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label>Description</Label>
              <Input
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={saving}>
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                Save Coupon
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
