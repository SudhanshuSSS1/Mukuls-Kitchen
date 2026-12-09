'use client';

import { useState } from 'react';
import { format } from 'date-fns';
import { Plus, ArrowUpDown, AlertTriangle, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { upsertIngredientAction, adjustInventoryAction } from '@/actions/admin';
import { formatCurrency } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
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

export function InventoryManager({ initialIngredients = [], initialTransactions = [] }) {
  const [ingredients, setIngredients] = useState(initialIngredients);
  const [transactions] = useState(initialTransactions);
  const [addOpen, setAddOpen] = useState(false);
  const [adjustTarget, setAdjustTarget] = useState(null);
  const [saving, setSaving] = useState(false);

  const [newIng, setNewIng] = useState({
    name: '',
    unit: 'kg',
    available_quantity: 0,
    min_stock_level: 2,
    cost_per_unit: 0,
  });

  const [adjustForm, setAdjustForm] = useState({
    transactionType: 'restock',
    quantityChange: '',
    notes: '',
  });

  const handleAddIngredient = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const saved = await upsertIngredientAction(newIng);
      setIngredients((prev) => [...prev, saved]);
      toast.success('Ingredient added');
      setAddOpen(false);
      setNewIng({ name: '', unit: 'kg', available_quantity: 0, min_stock_level: 2, cost_per_unit: 0 });
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleAdjust = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await adjustInventoryAction({
        ingredientId: adjustTarget.id,
        transactionType: adjustForm.transactionType,
        quantityChange: Number(adjustForm.quantityChange),
        notes: adjustForm.notes,
      });
      setIngredients((prev) =>
        prev.map((i) =>
          i.id === adjustTarget.id ? { ...i, available_quantity: res.newQty } : i
        )
      );
      toast.success('Inventory updated');
      setAdjustTarget(null);
      window.location.reload();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          Track raw ingredients, low-stock thresholds, and automated recipe deductions.
        </p>
        <Button onClick={() => setAddOpen(true)} className="gap-2">
          <Plus className="h-4 w-4" /> Add Ingredient
        </Button>
      </div>

      <Card>
        <CardContent className="p-0 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b bg-muted/40 text-left text-xs uppercase text-muted-foreground">
              <tr>
                <th className="p-3.5">Ingredient</th>
                <th className="p-3.5">Available Stock</th>
                <th className="p-3.5">Min Level</th>
                <th className="p-3.5">Unit Cost</th>
                <th className="p-3.5">Status</th>
                <th className="p-3.5 text-right">Adjust</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {ingredients.map((ing) => {
                const isLow = Number(ing.available_quantity) <= Number(ing.min_stock_level);
                return (
                  <tr key={ing.id}>
                    <td className="p-3.5 font-medium">{ing.name}</td>
                    <td className="p-3.5 font-semibold">
                      {ing.available_quantity} {ing.unit}
                    </td>
                    <td className="p-3.5 text-muted-foreground">
                      {ing.min_stock_level} {ing.unit}
                    </td>
                    <td className="p-3.5">{formatCurrency(ing.cost_per_unit)}</td>
                    <td className="p-3.5">
                      {isLow ? (
                        <Badge variant="destructive" className="gap-1">
                          <AlertTriangle className="h-3 w-3" /> Low Stock
                        </Badge>
                      ) : (
                        <Badge variant="success">Healthy</Badge>
                      )}
                    </td>
                    <td className="p-3.5 text-right">
                      <Button
                        variant="outline"
                        size="sm"
                        className="gap-1.5"
                        onClick={() => {
                          setAdjustTarget(ing);
                          setAdjustForm({ transactionType: 'restock', quantityChange: '', notes: '' });
                        }}
                      >
                        <ArrowUpDown className="h-3.5 w-3.5" /> Update Stock
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Recent Inventory Ledger</CardTitle>
        </CardHeader>
        <CardContent className="p-0 overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="border-b bg-muted/40 text-left uppercase text-muted-foreground">
              <tr>
                <th className="p-3">Time</th>
                <th className="p-3">Ingredient</th>
                <th className="p-3">Type</th>
                <th className="p-3">Change</th>
                <th className="p-3">New Qty</th>
                <th className="p-3">Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {transactions.map((t) => (
                <tr key={t.id}>
                  <td className="p-3 text-muted-foreground">
                    {format(new Date(t.created_at), 'dd MMM, hh:mm a')}
                  </td>
                  <td className="p-3 font-medium">{t.ingredient?.name}</td>
                  <td className="p-3 capitalize">{t.transaction_type.replace(/_/g, ' ')}</td>
                  <td
                    className={`p-3 font-semibold ${
                      Number(t.quantity_change) >= 0 ? 'text-emerald-600' : 'text-rose-600'
                    }`}
                  >
                    {Number(t.quantity_change) >= 0 ? '+' : ''}
                    {t.quantity_change} {t.ingredient?.unit}
                  </td>
                  <td className="p-3">
                    {t.new_quantity} {t.ingredient?.unit}
                  </td>
                  <td className="p-3 text-muted-foreground">{t.notes || '-'}</td>
                </tr>
              ))}
              {transactions.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-muted-foreground">
                    No inventory transactions recorded yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </CardContent>
      </Card>

      {/* Add Ingredient Dialog */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add New Ingredient</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleAddIngredient} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Name</Label>
                <Input required value={newIng.name} onChange={(e) => setNewIng({ ...newIng, name: e.target.value })} />
              </div>
              <div className="space-y-1">
                <Label>Unit (kg, liters, pcs)</Label>
                <Input required value={newIng.unit} onChange={(e) => setNewIng({ ...newIng, unit: e.target.value })} />
              </div>
              <div className="space-y-1">
                <Label>Initial Quantity</Label>
                <Input type="number" step="0.001" value={newIng.available_quantity} onChange={(e) => setNewIng({ ...newIng, available_quantity: e.target.value })} />
              </div>
              <div className="space-y-1">
                <Label>Minimum Stock Level</Label>
                <Input type="number" step="0.001" value={newIng.min_stock_level} onChange={(e) => setNewIng({ ...newIng, min_stock_level: e.target.value })} />
              </div>
              <div className="space-y-1 col-span-2">
                <Label>Cost Per Unit (₹)</Label>
                <Input type="number" step="0.01" value={newIng.cost_per_unit} onChange={(e) => setNewIng({ ...newIng, cost_per_unit: e.target.value })} />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setAddOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={saving}>
                {saving && <Loader2 className="h-4 w-4 animate-spin" />} Save
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Stock Adjustment Dialog */}
      <Dialog open={Boolean(adjustTarget)} onOpenChange={() => setAdjustTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Update Stock — {adjustTarget?.name}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleAdjust} className="space-y-3">
            <div className="space-y-1">
              <Label>Transaction Type</Label>
              <Select
                value={adjustForm.transactionType}
                onValueChange={(v) => setAdjustForm({ ...adjustForm, transactionType: v })}
              >
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="restock">Restock (+)</SelectItem>
                  <SelectItem value="wastage">Wastage (-)</SelectItem>
                  <SelectItem value="adjustment">Manual Adjustment (+/-)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Quantity ({adjustTarget?.unit})</Label>
              <Input
                required
                type="number"
                step="0.001"
                value={adjustForm.quantityChange}
                onChange={(e) => setAdjustForm({ ...adjustForm, quantityChange: e.target.value })}
              />
            </div>
            <div className="space-y-1">
              <Label>Notes</Label>
              <Input
                placeholder="Supplier invoice or reason"
                value={adjustForm.notes}
                onChange={(e) => setAdjustForm({ ...adjustForm, notes: e.target.value })}
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setAdjustTarget(null)}>Cancel</Button>
              <Button type="submit" disabled={saving}>Apply Update</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
