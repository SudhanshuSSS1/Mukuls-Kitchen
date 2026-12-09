import Link from 'next/link';
import { format, subDays, startOfDay } from 'date-fns';
import {
  ShoppingBag,
  IndianRupee,
  Clock,
  CheckCircle2,
  XCircle,
  TrendingUp,
  Bike,
  AlertTriangle,
} from 'lucide-react';
import { createAdminClient, createClient } from '@/lib/supabase/server';
import { formatCurrency, ORDER_STATUS_COLORS, ORDER_STATUS_LABELS } from '@/lib/utils';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { DashboardCharts } from '@/components/admin/DashboardCharts';

export const dynamic = 'force-dynamic';

export default async function AdminDashboardPage() {
  const db = createAdminClient() || (await createClient());

  const [{ data: orders }, { data: orderItems }, { data: ingredients }, { data: partners }] =
    await Promise.all([
      db
        .from('orders')
        .select('id, order_number, customer_name, status, payment_status, total_amount, created_at')
        .order('created_at', { ascending: false }),
      db
        .from('order_items')
        .select('product_name, quantity, total_price, order:orders!inner(status)')
        .neq('order.status', 'cancelled')
        .neq('order.status', 'rejected'),
      db
        .from('ingredients')
        .select('id, name, unit, available_quantity, min_stock_level')
        .order('available_quantity', { ascending: true }),
      db
        .from('delivery_partners')
        .select('id, is_active, is_available'),
    ]);

  const allOrders = orders || [];
  const todayStart = startOfDay(new Date());

  const validOrders = allOrders.filter(
    (o) => o.status !== 'cancelled' && o.status !== 'rejected'
  );
  const todaysOrders = allOrders.filter((o) => new Date(o.created_at) >= todayStart);
  const todaysValidOrders = validOrders.filter((o) => new Date(o.created_at) >= todayStart);

  const totalRevenue = validOrders.reduce((s, o) => s + Number(o.total_amount || 0), 0);
  const todaysRevenue = todaysValidOrders.reduce((s, o) => s + Number(o.total_amount || 0), 0);
  const pendingOrders = allOrders.filter((o) =>
    ['placed', 'accepted', 'preparing', 'ready_for_pickup', 'out_for_delivery'].includes(o.status)
  ).length;
  const completedOrders = allOrders.filter((o) => o.status === 'delivered').length;
  const cancelledOrders = allOrders.filter(
    (o) => o.status === 'cancelled' || o.status === 'rejected'
  ).length;
  const avgOrderValue = validOrders.length > 0 ? totalRevenue / validOrders.length : 0;

  const activePartners = (partners || []).filter((p) => p.is_active && p.is_available).length;
  const lowStock = (ingredients || []).filter(
    (i) => Number(i.available_quantity) <= Number(i.min_stock_level)
  );

  // Build 14-day series
  const dailyMap = new Map();
  for (let i = 13; i >= 0; i--) {
    const key = format(subDays(new Date(), i), 'MMM dd');
    dailyMap.set(key, { date: key, revenue: 0, orders: 0 });
  }
  for (const o of validOrders) {
    const key = format(new Date(o.created_at), 'MMM dd');
    if (dailyMap.has(key)) {
      const entry = dailyMap.get(key);
      entry.revenue = +(entry.revenue + Number(o.total_amount || 0)).toFixed(2);
      entry.orders += 1;
    }
  }
  const dailySeries = Array.from(dailyMap.values());

  // Best-selling products
  const prodSales = new Map();
  for (const item of orderItems || []) {
    const cur = prodSales.get(item.product_name) || 0;
    prodSales.set(item.product_name, cur + Number(item.quantity || 0));
  }
  const topProducts = Array.from(prodSales.entries())
    .map(([name, quantity]) => ({ name, quantity }))
    .sort((a, b) => b.quantity - a.quantity)
    .slice(0, 6);

  const statCards = [
    { label: "Today's Orders", value: todaysOrders.length, sub: `${allOrders.length} total orders`, icon: ShoppingBag, color: 'text-blue-600' },
    { label: "Today's Revenue", value: formatCurrency(todaysRevenue), sub: `${formatCurrency(totalRevenue)} lifetime`, icon: IndianRupee, color: 'text-emerald-600' },
    { label: 'Active / Pending', value: pendingOrders, sub: 'Orders in kitchen pipeline', icon: Clock, color: 'text-amber-600' },
    { label: 'Completed Orders', value: completedOrders, sub: `${cancelledOrders} cancelled/rejected`, icon: CheckCircle2, color: 'text-emerald-600' },
    { label: 'Avg Order Value', value: formatCurrency(avgOrderValue), sub: 'Across valid orders', icon: TrendingUp, color: 'text-indigo-600' },
    { label: 'Active Riders', value: activePartners, sub: `${(partners || []).length} registered`, icon: Bike, color: 'text-orange-600' },
    { label: 'Low Stock Alerts', value: lowStock.length, sub: 'Ingredients below minimum', icon: AlertTriangle, color: lowStock.length > 0 ? 'text-rose-600' : 'text-slate-500' },
    { label: 'Cancelled Orders', value: cancelledOrders, sub: 'Cancelled or rejected', icon: XCircle, color: 'text-rose-600' },
  ];

  return (
    <div className="space-y-6">
      {/* KPI Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <Card key={card.label}>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  {card.label}
                </CardTitle>
                <Icon className={`h-4 w-4 ${card.color}`} />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{card.value}</div>
                <p className="mt-1 text-xs text-muted-foreground">{card.sub}</p>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Charts */}
      <DashboardCharts dailySeries={dailySeries} topProducts={topProducts} />

      {/* Recent Orders & Low Stock */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Recent Orders</CardTitle>
            <Button asChild variant="outline" size="sm">
              <Link href="/admin/orders">Manage All Orders</Link>
            </Button>
          </CardHeader>
          <CardContent>
            {allOrders.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                No orders placed yet.
              </p>
            ) : (
              <div className="space-y-3">
                {allOrders.slice(0, 6).map((o) => (
                  <div
                    key={o.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3 text-sm"
                  >
                    <div>
                      <p className="font-semibold">{o.order_number}</p>
                      <p className="text-xs text-muted-foreground">
                        {o.customer_name} • {format(new Date(o.created_at), 'dd MMM, hh:mm a')}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge className={ORDER_STATUS_COLORS[o.status] || ''}>
                        {ORDER_STATUS_LABELS[o.status] || o.status}
                      </Badge>
                      <span className="font-semibold">{formatCurrency(o.total_amount)}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Low Stock Ingredients</CardTitle>
            <Button asChild variant="outline" size="sm">
              <Link href="/admin/inventory">Inventory</Link>
            </Button>
          </CardHeader>
          <CardContent>
            {lowStock.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                All ingredients are sufficiently stocked.
              </p>
            ) : (
              <div className="space-y-3">
                {lowStock.map((ing) => (
                  <div
                    key={ing.id}
                    className="flex items-center justify-between rounded-lg border border-rose-200 bg-rose-50/70 p-3 text-sm"
                  >
                    <div>
                      <p className="font-semibold text-rose-900">{ing.name}</p>
                      <p className="text-xs text-rose-700">
                        Min required: {ing.min_stock_level} {ing.unit}
                      </p>
                    </div>
                    <Badge variant="destructive">
                      {ing.available_quantity} {ing.unit}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
