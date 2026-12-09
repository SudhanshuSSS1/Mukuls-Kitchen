'use client';

import { useState } from 'react';
import Image from 'next/image';
import { Plus, Pencil, Trash2, Upload, Search, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import {
  upsertProductAction,
  deleteProductAction,
  toggleProductAvailabilityAction,
} from '@/actions/admin';
import { formatCurrency } from '@/lib/utils';
import { VegBadge } from '@/components/shared/VegBadge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

const EMPTY_FORM = {
  id: null,
  category_id: '',
  name: '',
  description: '',
  price: '',
  discount_price: '',
  is_veg: true,
  prep_time_mins: 20,
  ingredients_info: '',
  allergens: '',
  is_available: true,
  is_featured: false,
  is_bestseller: false,
  is_todays_special: false,
  imageUrls: [],
  variants: [],
  customizations: [],
  recipes: [],
};

export function ProductsManager({ initialProducts = [], categories = [], ingredients = [] }) {
  const [products, setProducts] = useState(initialProducts);
  const [search, setSearch] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [newImageUrl, setNewImageUrl] = useState('');
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  const openCreate = () => {
    setForm({
      ...EMPTY_FORM,
      category_id: categories[0]?.id || '',
    });
    setDialogOpen(true);
  };

  const openEdit = (p) => {
    setForm({
      id: p.id,
      category_id: p.category_id || categories[0]?.id || '',
      name: p.name,
      description: p.description || '',
      price: p.price,
      discount_price: p.discount_price ?? '',
      is_veg: p.is_veg,
      prep_time_mins: p.prep_time_mins || 20,
      ingredients_info: p.ingredients_info || '',
      allergens: p.allergens || '',
      is_available: p.is_available,
      is_featured: p.is_featured,
      is_bestseller: p.is_bestseller,
      is_todays_special: p.is_todays_special,
      imageUrls: (p.images || []).map((i) => i.image_url),
      variants: (p.variants || []).map((v) => ({
        name: v.name,
        price_delta: v.price_delta,
        is_available: v.is_available,
      })),
      customizations: (p.customizations || []).map((c) => ({
        group_name: c.group_name,
        option_name: c.option_name,
        price_delta: c.price_delta,
      })),
      recipes: (p.recipes || []).map((r) => ({
        ingredient_id: r.ingredient_id,
        quantity_required: r.quantity_required,
      })),
    });
    setDialogOpen(true);
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('folder', 'products');
      const res = await fetch('/api/admin/upload', { method: 'POST', body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setForm((prev) => ({ ...prev, imageUrls: [...prev.imageUrls, data.url] }));
      toast.success('Image uploaded');
    } catch (err) {
      toast.error(err.message || 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const saved = await upsertProductAction({
        ...form,
        price: Number(form.price),
        discount_price: form.discount_price === '' ? null : Number(form.discount_price),
        prep_time_mins: Number(form.prep_time_mins || 20),
      });
      toast.success(form.id ? 'Dish updated' : 'Dish created');
      setDialogOpen(false);
      // Reload page data cleanly
      window.location.reload();
      return saved;
    } catch (err) {
      toast.error(err.message || 'Failed to save product');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleAvailability = async (p) => {
    try {
      const next = !p.is_available;
      await toggleProductAvailabilityAction(p.id, next);
      setProducts((prev) =>
        prev.map((item) => (item.id === p.id ? { ...item, is_available: next } : item))
      );
      toast.success(`${p.name} marked ${next ? 'Available' : 'Unavailable'}`);
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteProductAction(deleteTarget.id);
      setProducts((prev) => prev.filter((p) => p.id !== deleteTarget.id));
      toast.success('Product deleted');
      setDeleteTarget(null);
    } catch (err) {
      toast.error(err.message);
    }
  };

  const filtered = products.filter((p) =>
    p.name.toLowerCase().includes(search.toLowerCase()) ||
    (p.category?.name || '').toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-xs">
          <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search dishes or categories..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <Button onClick={openCreate} className="gap-2">
          <Plus className="h-4 w-4" /> Add New Dish
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {filtered.map((p) => {
          const img = p.images?.find((i) => i.is_primary)?.image_url || p.images?.[0]?.image_url;
          return (
            <Card key={p.id} className="overflow-hidden">
              <div className="flex gap-3 p-4">
                <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-lg bg-muted">
                  {img ? (
                    <Image src={img} alt={p.name} fill className="object-cover" />
                  ) : (
                    <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
                      No Img
                    </div>
                  )}
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <VegBadge isVeg={p.is_veg} />
                      <h3 className="truncate font-semibold text-sm">{p.name}</h3>
                    </div>
                  </div>
                  <p className="text-xs text-muted-foreground">{p.category?.name || 'Uncategorized'}</p>
                  <div className="flex items-center gap-2 text-sm">
                    <span className="font-bold">
                      {formatCurrency(p.discount_price ?? p.price)}
                    </span>
                    {p.discount_price && (
                      <span className="text-xs text-muted-foreground line-through">
                        {formatCurrency(p.price)}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-1 pt-1">
                    {p.is_bestseller && <Badge variant="warning">Bestseller</Badge>}
                    {p.is_todays_special && <Badge>Special</Badge>}
                    {p.is_featured && <Badge variant="secondary">Featured</Badge>}
                  </div>
                </div>
              </div>
              <CardContent className="flex items-center justify-between border-t bg-muted/20 px-4 py-2.5">
                <div className="flex items-center gap-2">
                  <Switch
                    checked={p.is_available}
                    onCheckedChange={() => handleToggleAvailability(p)}
                  />
                  <span className="text-xs font-medium">
                    {p.is_available ? 'Available' : 'Out of Stock'}
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  <Button variant="ghost" size="icon" onClick={() => openEdit(p)}>
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="text-rose-600 hover:text-rose-700"
                    onClick={() => setDeleteTarget(p)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Add / Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{form.id ? 'Edit Food Item' : 'Add Food Item'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Dish Name</Label>
                <Input
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Category</Label>
                <Select
                  value={form.category_id}
                  onValueChange={(v) => setForm({ ...form, category_id: v })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select category" />
                  </SelectTrigger>
                  <SelectContent>
                    {categories.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Price (INR)</Label>
                <Input
                  required
                  type="number"
                  step="0.01"
                  value={form.price}
                  onChange={(e) => setForm({ ...form, price: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Discount Price (Optional)</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={form.discount_price}
                  onChange={(e) => setForm({ ...form, discount_price: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Prep Time (Mins)</Label>
                <Input
                  type="number"
                  value={form.prep_time_mins}
                  onChange={(e) => setForm({ ...form, prep_time_mins: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Allergens</Label>
                <Input
                  placeholder="e.g. Dairy, Gluten, Nuts"
                  value={form.allergens}
                  onChange={(e) => setForm({ ...form, allergens: e.target.value })}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Description</Label>
              <Textarea
                rows={2}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
              />
            </div>

            <div className="space-y-1.5">
              <Label>Ingredients Info</Label>
              <Input
                placeholder="Comma-separated ingredients displayed to customers"
                value={form.ingredients_info}
                onChange={(e) => setForm({ ...form, ingredients_info: e.target.value })}
              />
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 rounded-lg border p-3">
              {[
                ['is_veg', 'Vegetarian'],
                ['is_available', 'Available'],
                ['is_featured', 'Featured'],
                ['is_bestseller', 'Bestseller'],
                ['is_todays_special', "Today's Special"],
              ].map(([key, label]) => (
                <label key={key} className="flex items-center gap-2 text-sm cursor-pointer">
                  <Switch
                    checked={Boolean(form[key])}
                    onCheckedChange={(v) => setForm({ ...form, [key]: v })}
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>

            {/* Images */}
            <div className="space-y-2 rounded-lg border p-3">
              <div className="flex items-center justify-between">
                <Label>Product Images</Label>
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium hover:bg-accent">
                  <Upload className="h-3.5 w-3.5" />
                  {uploading ? 'Uploading...' : 'Upload Image'}
                  <input type="file" accept="image/*" className="hidden" onChange={handleFileUpload} />
                </label>
              </div>
              <div className="flex gap-2">
                <Input
                  placeholder="Or paste image URL..."
                  value={newImageUrl}
                  onChange={(e) => setNewImageUrl(e.target.value)}
                />
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    if (!newImageUrl.trim()) return;
                    setForm((prev) => ({
                      ...prev,
                      imageUrls: [...prev.imageUrls, newImageUrl.trim()],
                    }));
                    setNewImageUrl('');
                  }}
                >
                  Add URL
                </Button>
              </div>
              <div className="flex flex-wrap gap-2">
                {form.imageUrls.map((url, idx) => (
                  <div key={idx} className="relative h-14 w-14 overflow-hidden rounded-md border">
                    <Image src={url} alt="Preview" fill className="object-cover" />
                    <button
                      type="button"
                      onClick={() =>
                        setForm((prev) => ({
                          ...prev,
                          imageUrls: prev.imageUrls.filter((_, i) => i !== idx),
                        }))
                      }
                      className="absolute right-0.5 top-0.5 rounded bg-black/70 px-1 text-[10px] text-white"
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Variants */}
            <div className="space-y-2 rounded-lg border p-3">
              <div className="flex items-center justify-between">
                <Label>Portion Variants (Optional)</Label>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    setForm((prev) => ({
                      ...prev,
                      variants: [...prev.variants, { name: '', price_delta: 0, is_available: true }],
                    }))
                  }
                >
                  + Variant
                </Button>
              </div>
              {form.variants.map((v, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <Input
                    placeholder="e.g. Large"
                    value={v.name}
                    onChange={(e) => {
                      const next = [...form.variants];
                      next[idx].name = e.target.value;
                      setForm({ ...form, variants: next });
                    }}
                  />
                  <Input
                    type="number"
                    placeholder="+ Price"
                    className="w-28"
                    value={v.price_delta}
                    onChange={(e) => {
                      const next = [...form.variants];
                      next[idx].price_delta = e.target.value;
                      setForm({ ...form, variants: next });
                    }}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() =>
                      setForm({
                        ...form,
                        variants: form.variants.filter((_, i) => i !== idx),
                      })
                    }
                  >
                    <Trash2 className="h-4 w-4 text-rose-500" />
                  </Button>
                </div>
              ))}
            </div>

            {/* Customizations */}
            <div className="space-y-2 rounded-lg border p-3">
              <div className="flex items-center justify-between">
                <Label>Customizations / Add-ons</Label>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    setForm((prev) => ({
                      ...prev,
                      customizations: [
                        ...prev.customizations,
                        { group_name: 'Add-ons', option_name: '', price_delta: 0 },
                      ],
                    }))
                  }
                >
                  + Add-on
                </Button>
              </div>
              {form.customizations.map((c, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-2">
                  <Input
                    placeholder="Group (e.g. Spice)"
                    className="col-span-4"
                    value={c.group_name}
                    onChange={(e) => {
                      const next = [...form.customizations];
                      next[idx].group_name = e.target.value;
                      setForm({ ...form, customizations: next });
                    }}
                  />
                  <Input
                    placeholder="Option (e.g. Extra Cheese)"
                    className="col-span-5"
                    value={c.option_name}
                    onChange={(e) => {
                      const next = [...form.customizations];
                      next[idx].option_name = e.target.value;
                      setForm({ ...form, customizations: next });
                    }}
                  />
                  <Input
                    type="number"
                    placeholder="+ ₹"
                    className="col-span-2"
                    value={c.price_delta}
                    onChange={(e) => {
                      const next = [...form.customizations];
                      next[idx].price_delta = e.target.value;
                      setForm({ ...form, customizations: next });
                    }}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="col-span-1"
                    onClick={() =>
                      setForm({
                        ...form,
                        customizations: form.customizations.filter((_, i) => i !== idx),
                      })
                    }
                  >
                    <Trash2 className="h-4 w-4 text-rose-500" />
                  </Button>
                </div>
              ))}
            </div>

            {/* Recipe Inventory Mapping */}
            <div className="space-y-2 rounded-lg border p-3">
              <div className="flex items-center justify-between">
                <Label>Recipe Ingredients (Auto-deducted on order)</Label>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    setForm((prev) => ({
                      ...prev,
                      recipes: [
                        ...prev.recipes,
                        { ingredient_id: ingredients[0]?.id || '', quantity_required: 0.1 },
                      ],
                    }))
                  }
                >
                  + Ingredient
                </Button>
              </div>
              {form.recipes.map((r, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <Select
                    value={r.ingredient_id}
                    onValueChange={(val) => {
                      const next = [...form.recipes];
                      next[idx].ingredient_id = val;
                      setForm({ ...form, recipes: next });
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Ingredient" />
                    </SelectTrigger>
                    <SelectContent>
                      {ingredients.map((ing) => (
                        <SelectItem key={ing.id} value={ing.id}>
                          {ing.name} ({ing.unit})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Input
                    type="number"
                    step="0.001"
                    className="w-32"
                    value={r.quantity_required}
                    onChange={(e) => {
                      const next = [...form.recipes];
                      next[idx].quantity_required = e.target.value;
                      setForm({ ...form, recipes: next });
                    }}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() =>
                      setForm({
                        ...form,
                        recipes: form.recipes.filter((_, i) => i !== idx),
                      })
                    }
                  >
                    <Trash2 className="h-4 w-4 text-rose-500" />
                  </Button>
                </div>
              ))}
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                Save Dish
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <Dialog open={Boolean(deleteTarget)} onOpenChange={() => setDeleteTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Dish?</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Are you sure you want to delete <strong>{deleteTarget?.name}</strong>? Historical orders will keep their snapshot name and pricing.
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteTarget(null)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleDelete}>
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
