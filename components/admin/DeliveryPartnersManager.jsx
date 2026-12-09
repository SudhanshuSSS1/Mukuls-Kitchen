'use client';

import { useState } from 'react';
import { Plus, Pencil, Bike, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import {
  createDeliveryPartnerAction,
  updateDeliveryPartnerAction,
} from '@/actions/admin';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';

export function DeliveryPartnersManager({ initialPartners = [] }) {
  const [partners, setPartners] = useState(initialPartners);
  const [createOpen, setCreateOpen] = useState(false);
  const [editTarget, setEditTarget] = useState(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    full_name: '',
    email: '',
    phone: '',
    password: '',
    vehicle_type: 'Bike',
    vehicle_number: '',
    license_number: '',
    current_zone: '',
  });

  const handleCreate = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await createDeliveryPartnerAction(form);
      toast.success('Delivery partner account created');
      setCreateOpen(false);
      window.location.reload();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleUpdate = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateDeliveryPartnerAction(editTarget.id, editTarget);
      setPartners((prev) =>
        prev.map((p) => (p.id === editTarget.id ? { ...p, ...editTarget } : p))
      );
      toast.success('Partner updated');
      setEditTarget(null);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          Manage your in-house delivery fleet and monitor performance.
        </p>
        <Button onClick={() => setCreateOpen(true)} className="gap-2">
          <Plus className="h-4 w-4" /> Add Delivery Partner
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {partners.map((p) => (
          <Card key={p.id}>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-primary">
                  <Bike className="h-5 w-5" />
                </div>
                <div>
                  <CardTitle className="text-base">
                    {p.profile?.full_name || 'Delivery Partner'}
                  </CardTitle>
                  <p className="text-xs text-muted-foreground">{p.profile?.phone || p.profile?.email}</p>
                </div>
              </div>
              <Badge variant={p.is_active ? (p.is_available ? 'success' : 'warning') : 'secondary'}>
                {!p.is_active ? 'Inactive' : p.is_available ? 'Online' : 'Offline'}
              </Badge>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <p className="text-muted-foreground">
                Vehicle: <strong className="text-foreground">{p.vehicle_type}</strong> {p.vehicle_number && `(${p.vehicle_number})`}
              </p>
              <p className="text-muted-foreground">
                Zone: <strong className="text-foreground">{p.current_zone || 'All Zones'}</strong>
              </p>
              <p className="text-muted-foreground">
                Completed Deliveries: <strong className="text-foreground">{p.total_deliveries}</strong>
              </p>
              <div className="flex justify-end pt-2">
                <Button variant="outline" size="sm" onClick={() => setEditTarget(p)}>
                  <Pencil className="h-3.5 w-3.5 mr-1" /> Edit
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Create Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Register Delivery Partner</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreate} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Full Name</Label>
                <Input required value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} />
              </div>
              <div className="space-y-1">
                <Label>Mobile</Label>
                <Input required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
              </div>
              <div className="space-y-1">
                <Label>Email</Label>
                <Input required type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
              </div>
              <div className="space-y-1">
                <Label>Temp Password</Label>
                <Input required type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
              </div>
              <div className="space-y-1">
                <Label>Vehicle Type</Label>
                <Input value={form.vehicle_type} onChange={(e) => setForm({ ...form, vehicle_type: e.target.value })} />
              </div>
              <div className="space-y-1">
                <Label>Vehicle Number</Label>
                <Input value={form.vehicle_number} onChange={(e) => setForm({ ...form, vehicle_number: e.target.value })} />
              </div>
            </div>
            <div className="space-y-1">
              <Label>Zone / Area</Label>
              <Input value={form.current_zone} onChange={(e) => setForm({ ...form, current_zone: e.target.value })} />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={saving}>
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                Create Partner
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Edit Dialog */}
      <Dialog open={Boolean(editTarget)} onOpenChange={() => setEditTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Delivery Partner</DialogTitle>
          </DialogHeader>
          {editTarget && (
            <form onSubmit={handleUpdate} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label>Vehicle Type</Label>
                  <Input
                    value={editTarget.vehicle_type || ''}
                    onChange={(e) => setEditTarget({ ...editTarget, vehicle_type: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <Label>Vehicle Number</Label>
                  <Input
                    value={editTarget.vehicle_number || ''}
                    onChange={(e) => setEditTarget({ ...editTarget, vehicle_number: e.target.value })}
                  />
                </div>
              </div>
              <div className="space-y-1">
                <Label>Zone</Label>
                <Input
                  value={editTarget.current_zone || ''}
                  onChange={(e) => setEditTarget({ ...editTarget, current_zone: e.target.value })}
                />
              </div>
              <div className="flex items-center gap-6 pt-2">
                <label className="flex items-center gap-2 text-sm">
                  <Switch
                    checked={editTarget.is_active}
                    onCheckedChange={(v) => setEditTarget({ ...editTarget, is_active: v })}
                  />
                  <span>Active Account</span>
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <Switch
                    checked={editTarget.is_available}
                    onCheckedChange={(v) => setEditTarget({ ...editTarget, is_available: v })}
                  />
                  <span>Online / Available</span>
                </label>
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setEditTarget(null)}>Cancel</Button>
                <Button type="submit" disabled={saving}>Save Changes</Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
