'use client';

import { useState } from 'react';
import Link from 'next/link';
import { MapPin, Trash2, Plus, Heart, User, ClipboardList, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import {
  updateProfileAction,
  upsertAddressAction,
  deleteAddressAction,
  toggleWishlistAction,
} from '@/actions/customer';
import { formatCurrency } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';

export function AccountClient({
  profile,
  initialAddresses = [],
  initialWishlist = [],
  initialTab = 'profile',
}) {
  const [fullName, setFullName] = useState(profile?.full_name || '');
  const [phone, setPhone] = useState(profile?.phone || '');
  const [savingProfile, setSavingProfile] = useState(false);

  const [addresses, setAddresses] = useState(initialAddresses);
  const [wishlist, setWishlist] = useState(initialWishlist);
  const [addrOpen, setAddrOpen] = useState(false);
  const [addrForm, setAddrForm] = useState({
    label: 'Home',
    recipient_name: profile?.full_name || '',
    phone: profile?.phone || '',
    address_line: '',
    landmark: '',
    city: 'Bengaluru',
    pincode: '',
    is_default: false,
  });

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await updateProfileAction({ full_name: fullName, phone });
      toast.success('Profile updated');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSaveAddress = async (e) => {
    e.preventDefault();
    try {
      const saved = await upsertAddressAction(addrForm);
      setAddresses((prev) => [saved, ...prev]);
      setAddrOpen(false);
      toast.success('Address added');
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleDeleteAddress = async (id) => {
    try {
      await deleteAddressAction(id);
      setAddresses((prev) => prev.filter((a) => a.id !== id));
      toast.success('Address removed');
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleRemoveWishlist = async (productId) => {
    try {
      await toggleWishlistAction(productId);
      setWishlist((prev) => prev.filter((w) => w.product_id !== productId));
      toast.success('Removed from wishlist');
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <div className="container py-8 space-y-6 max-w-4xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">My Account</h1>
          <p className="text-sm text-muted-foreground">{profile?.email}</p>
        </div>
        <Button asChild variant="outline" className="gap-2">
          <Link href="/orders">
            <ClipboardList className="h-4 w-4" /> View My Orders
          </Link>
        </Button>
      </div>

      <Tabs defaultValue={initialTab}>
        <TabsList>
          <TabsTrigger value="profile" className="gap-1.5">
            <User className="h-4 w-4" /> Profile
          </TabsTrigger>
          <TabsTrigger value="addresses" className="gap-1.5">
            <MapPin className="h-4 w-4" /> Addresses ({addresses.length})
          </TabsTrigger>
          <TabsTrigger value="wishlist" className="gap-1.5">
            <Heart className="h-4 w-4" /> Wishlist ({wishlist.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="profile">
          <Card>
            <CardHeader>
              <CardTitle>Personal Information</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSaveProfile} className="space-y-4 max-w-md">
                <div className="space-y-1.5">
                  <Label>Full Name</Label>
                  <Input value={fullName} onChange={(e) => setFullName(e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label>Mobile Number</Label>
                  <Input value={phone} onChange={(e) => setPhone(e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label>Email</Label>
                  <Input disabled value={profile?.email || ''} />
                </div>
                <Button type="submit" disabled={savingProfile}>
                  {savingProfile && <Loader2 className="h-4 w-4 animate-spin" />}
                  Save Profile
                </Button>
              </form>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="addresses" className="space-y-4">
          <div className="flex justify-end">
            <Button onClick={() => setAddrOpen(true)} className="gap-1.5">
              <Plus className="h-4 w-4" /> Add Address
            </Button>
          </div>
          {addresses.length === 0 ? (
            <Card>
              <CardContent className="py-10 text-center text-sm text-muted-foreground">
                No saved addresses yet.
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {addresses.map((a) => (
                <Card key={a.id}>
                  <CardContent className="p-4 flex items-start justify-between gap-2">
                    <div className="space-y-1 text-sm">
                      <p className="font-semibold">{a.label}</p>
                      <p className="text-xs text-muted-foreground">{a.recipient_name} • {a.phone}</p>
                      <p className="text-xs text-muted-foreground">
                        {a.address_line}{a.landmark ? `, ${a.landmark}` : ''}
                      </p>
                      <p className="text-xs text-muted-foreground">{a.city} - {a.pincode}</p>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="text-rose-600"
                      onClick={() => handleDeleteAddress(a.id)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="wishlist">
          {wishlist.length === 0 ? (
            <Card>
              <CardContent className="py-10 text-center text-sm text-muted-foreground">
                Your wishlist is empty. Tap the heart icon on any dish to save it here.
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {wishlist.map((w) => (
                <Card key={w.id}>
                  <CardContent className="p-4 flex items-center justify-between gap-3">
                    <div>
                      <Link href={`/product/${w.product?.slug}`} className="font-semibold hover:text-primary">
                        {w.product?.name}
                      </Link>
                      <p className="text-sm text-primary font-bold">
                        {formatCurrency(w.product?.discount_price ?? w.product?.price)}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <Button asChild size="sm" variant="outline">
                        <Link href={`/product/${w.product?.slug}`}>View</Link>
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="text-rose-600"
                        onClick={() => handleRemoveWishlist(w.product_id)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>

      <Dialog open={addrOpen} onOpenChange={setAddrOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add New Address</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSaveAddress} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Label</Label>
                <Input required value={addrForm.label} onChange={(e) => setAddrForm({ ...addrForm, label: e.target.value })} />
              </div>
              <div className="space-y-1">
                <Label>Recipient</Label>
                <Input required value={addrForm.recipient_name} onChange={(e) => setAddrForm({ ...addrForm, recipient_name: e.target.value })} />
              </div>
              <div className="space-y-1">
                <Label>Mobile</Label>
                <Input required value={addrForm.phone} onChange={(e) => setAddrForm({ ...addrForm, phone: e.target.value })} />
              </div>
              <div className="space-y-1">
                <Label>Pincode</Label>
                <Input required value={addrForm.pincode} onChange={(e) => setAddrForm({ ...addrForm, pincode: e.target.value })} />
              </div>
            </div>
            <div className="space-y-1">
              <Label>Address Line</Label>
              <Input required value={addrForm.address_line} onChange={(e) => setAddrForm({ ...addrForm, address_line: e.target.value })} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Landmark</Label>
                <Input value={addrForm.landmark} onChange={(e) => setAddrForm({ ...addrForm, landmark: e.target.value })} />
              </div>
              <div className="space-y-1">
                <Label>City</Label>
                <Input required value={addrForm.city} onChange={(e) => setAddrForm({ ...addrForm, city: e.target.value })} />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setAddrOpen(false)}>Cancel</Button>
              <Button type="submit">Save</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
