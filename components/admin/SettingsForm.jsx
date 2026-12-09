'use client';

import { useState } from 'react';
import { Upload, Loader2, Save } from 'lucide-react';
import { toast } from 'sonner';
import { updateBusinessSettingsAction } from '@/actions/admin';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

export function SettingsForm({ initialSettings }) {
  const [form, setForm] = useState({
    ...initialSettings,
    serviceable_pincodes_text: (initialSettings.serviceable_pincodes || []).join(', '),
    social_links: initialSettings.social_links || { instagram: '', facebook: '', twitter: '' },
  });
  const [saving, setSaving] = useState(false);

  const uploadMedia = async (e, field) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('folder', 'branding');
      const res = await fetch('/api/admin/upload', { method: 'POST', body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setForm((prev) => ({ ...prev, [field]: data.url }));
      toast.success('Image uploaded');
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const pincodes = form.serviceable_pincodes_text
        .split(',')
        .map((p) => p.trim())
        .filter(Boolean);

      await updateBusinessSettingsAction({
        ...form,
        serviceable_pincodes: pincodes,
        delivery_charge: Number(form.delivery_charge),
        free_delivery_above: Number(form.free_delivery_above),
        min_order_value: Number(form.min_order_value),
        tax_percentage: Number(form.tax_percentage),
        delivery_radius_km: Number(form.delivery_radius_km),
      });
      toast.success('Business settings updated!');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6 max-w-4xl">
      <Card>
        <CardHeader>
          <CardTitle>Brand Identity & Contact</CardTitle>
          <CardDescription>Customize your cloud kitchen name, logo, banner, and contact info</CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label>Brand Name</Label>
            <Input required value={form.brand_name} onChange={(e) => setForm({ ...form, brand_name: e.target.value })} />
          </div>
          <div className="space-y-1.5">
            <Label>Tagline</Label>
            <Input value={form.tagline || ''} onChange={(e) => setForm({ ...form, tagline: e.target.value })} />
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label>Logo URL</Label>
              <label className="cursor-pointer text-xs text-primary flex items-center gap-1">
                <Upload className="h-3.5 w-3.5" /> Upload
                <input type="file" accept="image/*" className="hidden" onChange={(e) => uploadMedia(e, 'logo_url')} />
              </label>
            </div>
            <Input value={form.logo_url || ''} onChange={(e) => setForm({ ...form, logo_url: e.target.value })} />
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label>Hero Banner URL</Label>
              <label className="cursor-pointer text-xs text-primary flex items-center gap-1">
                <Upload className="h-3.5 w-3.5" /> Upload
                <input type="file" accept="image/*" className="hidden" onChange={(e) => uploadMedia(e, 'banner_url')} />
              </label>
            </div>
            <Input value={form.banner_url || ''} onChange={(e) => setForm({ ...form, banner_url: e.target.value })} />
          </div>
          <div className="space-y-1.5">
            <Label>Contact Phone</Label>
            <Input required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          </div>
          <div className="space-y-1.5">
            <Label>WhatsApp Number</Label>
            <Input value={form.whatsapp_number || ''} onChange={(e) => setForm({ ...form, whatsapp_number: e.target.value })} />
          </div>
          <div className="space-y-1.5">
            <Label>Support Email</Label>
            <Input required type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          </div>
          <div className="space-y-1.5">
            <Label>Kitchen Pincode</Label>
            <Input required value={form.pincode} onChange={(e) => setForm({ ...form, pincode: e.target.value })} />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label>Kitchen Address</Label>
            <Input required value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
          </div>
          <div className="space-y-1.5">
            <Label>City</Label>
            <Input required value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Opens At</Label>
              <Input value={form.opening_hours} onChange={(e) => setForm({ ...form, opening_hours: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Closes At</Label>
              <Input value={form.closing_hours} onChange={(e) => setForm({ ...form, closing_hours: e.target.value })} />
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Delivery, Pricing & Operations</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label>Delivery Charge (₹)</Label>
            <Input type="number" step="0.01" value={form.delivery_charge} onChange={(e) => setForm({ ...form, delivery_charge: e.target.value })} />
          </div>
          <div className="space-y-1.5">
            <Label>Free Delivery Above (₹)</Label>
            <Input type="number" step="0.01" value={form.free_delivery_above} onChange={(e) => setForm({ ...form, free_delivery_above: e.target.value })} />
          </div>
          <div className="space-y-1.5">
            <Label>Minimum Order Value (₹)</Label>
            <Input type="number" step="0.01" value={form.min_order_value} onChange={(e) => setForm({ ...form, min_order_value: e.target.value })} />
          </div>
          <div className="space-y-1.5">
            <Label>Tax / GST (%)</Label>
            <Input type="number" step="0.01" value={form.tax_percentage} onChange={(e) => setForm({ ...form, tax_percentage: e.target.value })} />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label>Serviceable Pincodes (comma-separated, leave blank to allow all)</Label>
            <Input
              value={form.serviceable_pincodes_text}
              onChange={(e) => setForm({ ...form, serviceable_pincodes_text: e.target.value })}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Deduct Inventory On Order Status</Label>
            <Select
              value={form.inventory_deduct_on_status}
              onValueChange={(v) => setForm({ ...form, inventory_deduct_on_status: v })}
            >
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="placed">Placed</SelectItem>
                <SelectItem value="accepted">Accepted (Recommended)</SelectItem>
                <SelectItem value="preparing">Preparing</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Customer Cancellation Allowed Until</Label>
            <Select
              value={form.cancellation_allowed_until}
              onValueChange={(v) => setForm({ ...form, cancellation_allowed_until: v })}
            >
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="placed">Placed Only</SelectItem>
                <SelectItem value="accepted">Before Preparation (Placed & Accepted)</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="sm:col-span-2 flex flex-wrap gap-6 pt-2">
            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <Switch checked={form.is_open} onCheckedChange={(v) => setForm({ ...form, is_open: v })} />
              <span>Kitchen Open for Orders</span>
            </label>
            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <Switch checked={form.pickup_enabled} onCheckedChange={(v) => setForm({ ...form, pickup_enabled: v })} />
              <span>Allow Customer Pickup</span>
            </label>
            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <Switch checked={form.auto_accept_orders} onCheckedChange={(v) => setForm({ ...form, auto_accept_orders: v })} />
              <span>Auto-Accept Incoming Orders</span>
            </label>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Social Media Links</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="space-y-1.5">
            <Label>Instagram URL</Label>
            <Input
              value={form.social_links?.instagram || ''}
              onChange={(e) =>
                setForm({ ...form, social_links: { ...form.social_links, instagram: e.target.value } })
              }
            />
          </div>
          <div className="space-y-1.5">
            <Label>Facebook URL</Label>
            <Input
              value={form.social_links?.facebook || ''}
              onChange={(e) =>
                setForm({ ...form, social_links: { ...form.social_links, facebook: e.target.value } })
              }
            />
          </div>
          <div className="space-y-1.5">
            <Label>X / Twitter URL</Label>
            <Input
              value={form.social_links?.twitter || ''}
              onChange={(e) =>
                setForm({ ...form, social_links: { ...form.social_links, twitter: e.target.value } })
              }
            />
          </div>
        </CardContent>
      </Card>

      <Button type="submit" size="lg" disabled={saving} className="gap-2">
        {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
        Save All Settings
      </Button>
    </form>
  );
}
