'use client';

import { useState } from 'react';
import { format } from 'date-fns';
import { Search, Eye, Download } from 'lucide-react';
import { toast } from 'sonner';
import { toggleCustomerActiveAction } from '@/actions/admin';
import { formatCurrency } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';

export function CustomersManager({ initialCustomers = [] }) {
  const [customers, setCustomers] = useState(initialCustomers);
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState(null);

  const handleToggle = async (customer) => {
    try {
      const next = !customer.is_active;
      await toggleCustomerActiveAction(customer.id, next);
      setCustomers((prev) =>
        prev.map((c) => (c.id === customer.id ? { ...c, is_active: next } : c))
      );
      toast.success(`Customer ${next ? 'activated' : 'deactivated'}`);
    } catch (err) {
      toast.error(err.message);
    }
  };

  const filtered = customers.filter((c) => {
    const q = search.toLowerCase();
    return (
      (c.full_name || '').toLowerCase().includes(q) ||
      (c.email || '').toLowerCase().includes(q) ||
      (c.phone || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-xs">
          <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search customers..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <Button asChild variant="outline" size="sm" className="gap-2">
          <a href="/api/admin/reports/export?type=customers">
            <Download className="h-4 w-4" /> Export Customers CSV
          </a>
        </Button>
      </div>

      <Card>
        <CardContent className="p-0 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b bg-muted/40 text-left text-xs uppercase text-muted-foreground">
              <tr>
                <th className="p-3.5">Customer</th>
                <th className="p-3.5">Contact</th>
                <th className="p-3.5">Orders</th>
                <th className="p-3.5">Total Spent</th>
                <th className="p-3.5">Status</th>
                <th className="p-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {filtered.map((c) => (
                <tr key={c.id} className="hover:bg-muted/20">
                  <td className="p-3.5">
                    <p className="font-medium">{c.full_name || 'Unnamed'}</p>
                    <p className="text-xs text-muted-foreground">
                      Joined {format(new Date(c.created_at), 'dd MMM yyyy')}
                    </p>
                  </td>
                  <td className="p-3.5">
                    <p>{c.email}</p>
                    <p className="text-xs text-muted-foreground">{c.phone || 'No phone'}</p>
                  </td>
                  <td className="p-3.5 font-medium">{c.orderCount}</td>
                  <td className="p-3.5 font-semibold">{formatCurrency(c.totalSpent)}</td>
                  <td className="p-3.5">
                    <div className="flex items-center gap-2">
                      <Switch checked={c.is_active} onCheckedChange={() => handleToggle(c)} />
                      <Badge variant={c.is_active ? 'success' : 'secondary'}>
                        {c.is_active ? 'Active' : 'Inactive'}
                      </Badge>
                    </div>
                  </td>
                  <td className="p-3.5 text-right">
                    <Button variant="ghost" size="sm" onClick={() => setSelected(c)}>
                      <Eye className="h-4 w-4 mr-1" /> History
                    </Button>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-muted-foreground">
                    No registered customers found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </CardContent>
      </Card>

      <Dialog open={Boolean(selected)} onOpenChange={() => setSelected(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{selected?.full_name || selected?.email} — Order History</DialogTitle>
          </DialogHeader>
          <div className="space-y-2 max-h-80 overflow-y-auto text-sm">
            {(selected?.orders || []).length === 0 ? (
              <p className="py-6 text-center text-muted-foreground">No orders placed yet.</p>
            ) : (
              selected.orders.map((o) => (
                <div key={o.id} className="flex items-center justify-between rounded-lg border p-2.5">
                  <div>
                    <p className="font-semibold">{o.order_number}</p>
                    <p className="text-xs text-muted-foreground">
                      {format(new Date(o.created_at), 'dd MMM yyyy, hh:mm a')} • {o.status}
                    </p>
                  </div>
                  <span className="font-semibold">{formatCurrency(o.total_amount)}</span>
                </div>
              ))
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
