import { subDays, subMonths, subYears, startOfDay } from 'date-fns';
import { createAdminClient, createClient } from '@/lib/supabase/server';
import { ReportsClient } from '@/components/admin/ReportsClient';

export const dynamic = 'force-dynamic';

export default async function AdminReportsPage() {
  const db = createAdminClient() || (await createClient());

  const [{ data: orders }, { data: orderItems }] = await Promise.all([
    db.from('orders').select('*').order('created_at', { ascending: false }),
    db
      .from('order_items')
      .select(
        'product_name, quantity, total_price, product:products(category:categories(name)), order:orders!inner(status)'
      )
      .neq('order.status', 'cancelled')
      .neq('order.status', 'rejected'),
  ]);

  const all = orders || [];
  const now = new Date();
  const ranges = {
    daily: startOfDay(now),
    weekly: subDays(now, 7),
    monthly: subMonths(now, 1),
    yearly: subYears(now, 1),
  };

  const periodSummary = {};
  for (const [key, since] of Object.entries(ranges)) {
    const slice = all.filter((o) => new Date(o.created_at) >= since);
    const valid = slice.filter((o) => o.status !== 'cancelled' && o.status !== 'rejected');
    const revenue = valid.reduce((s, o) => s + Number(o.total_amount || 0), 0);
    periodSummary[key] = {
      orders: slice.length,
      revenue,
      avgOrderValue: valid.length ? revenue / valid.length : 0,
      cancelled: slice.filter((o) => o.status === 'cancelled' || o.status === 'rejected').length,
    };
  }

  // Category sales
  const catMap = new Map();
  const prodMap = new Map();
  for (const item of orderItems || []) {
    const catName = item.product?.category?.name || 'Other';
    catMap.set(catName, (catMap.get(catName) || 0) + Number(item.total_price || 0));

    const cur = prodMap.get(item.product_name) || { name: item.product_name, quantity: 0, revenue: 0 };
    cur.quantity += Number(item.quantity || 0);
    cur.revenue += Number(item.total_price || 0);
    prodMap.set(item.product_name, cur);
  }

  const categorySales = Array.from(catMap.entries()).map(([name, revenue]) => ({
    name,
    revenue: +revenue.toFixed(2),
  }));

  const bestSellers = Array.from(prodMap.values())
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 10);

  // Payment breakdown
  const payMap = new Map();
  for (const o of all) {
    const m = (o.payment_method || 'unknown').toUpperCase();
    payMap.set(m, (payMap.get(m) || 0) + 1);
  }
  const paymentBreakdown = Array.from(payMap.entries()).map(([name, value]) => ({
    name,
    value,
  }));

  const cancellations = all
    .filter((o) => o.status === 'cancelled' || o.status === 'rejected')
    .slice(0, 10);

  return (
    <ReportsClient
      periodSummary={periodSummary}
      categorySales={categorySales}
      paymentBreakdown={paymentBreakdown}
      bestSellers={bestSellers}
      cancellations={cancellations}
    />
  );
}
