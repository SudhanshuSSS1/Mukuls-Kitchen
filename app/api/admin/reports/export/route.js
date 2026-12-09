import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/services/auth';

function escapeCsv(val) {
  const str = String(val ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export async function GET(request) {
  try {
    const { adminClient, supabase } = await requireAdmin();
    const db = adminClient || supabase;
    const { searchParams } = new URL(request.url);
    const type = searchParams.get('type') || 'orders';

    let csv = '';
    let filename = `${type}-report.csv`;

    if (type === 'payments') {
      const { data } = await db
        .from('payments')
        .select('created_at, payment_method, provider, provider_order_id, provider_payment_id, amount, currency, status, order:orders(order_number, customer_name)')
        .order('created_at', { ascending: false });

      const headers = ['Date', 'Order Number', 'Customer', 'Method', 'Provider', 'Provider Order ID', 'Provider Payment ID', 'Amount', 'Status'];
      const rows = (data || []).map((p) => [
        p.created_at,
        p.order?.order_number || '',
        p.order?.customer_name || '',
        p.payment_method,
        p.provider,
        p.provider_order_id || '',
        p.provider_payment_id || '',
        p.amount,
        p.status,
      ]);
      csv = [headers, ...rows].map((r) => r.map(escapeCsv).join(',')).join('\n');
    } else if (type === 'customers') {
      const { data: profiles } = await db
        .from('profiles')
        .select('id, full_name, email, phone, is_active, created_at')
        .eq('role', 'customer')
        .order('created_at', { ascending: false });

      const { data: orders } = await db
        .from('orders')
        .select('customer_id, total_amount, status');

      const stats = new Map();
      for (const o of orders || []) {
        const cur = stats.get(o.customer_id) || { count: 0, spent: 0 };
        cur.count += 1;
        if (o.status !== 'cancelled' && o.status !== 'rejected') {
          cur.spent += Number(o.total_amount || 0);
        }
        stats.set(o.customer_id, cur);
      }

      const headers = ['Name', 'Email', 'Phone', 'Active', 'Total Orders', 'Total Spent (INR)', 'Joined'];
      const rows = (profiles || []).map((c) => {
        const st = stats.get(c.id) || { count: 0, spent: 0 };
        return [c.full_name, c.email, c.phone || '', c.is_active ? 'Yes' : 'No', st.count, st.spent.toFixed(2), c.created_at];
      });
      csv = [headers, ...rows].map((r) => r.map(escapeCsv).join(',')).join('\n');
    } else {
      const { data } = await db
        .from('orders')
        .select('order_number, created_at, customer_name, customer_phone, order_type, status, payment_method, payment_status, subtotal, discount_amount, delivery_charge, tax_amount, total_amount')
        .order('created_at', { ascending: false });

      const headers = ['Order Number', 'Date', 'Customer', 'Phone', 'Type', 'Order Status', 'Payment Method', 'Payment Status', 'Subtotal', 'Discount', 'Delivery', 'Tax', 'Total'];
      const rows = (data || []).map((o) => [
        o.order_number,
        o.created_at,
        o.customer_name,
        o.customer_phone,
        o.order_type,
        o.status,
        o.payment_method,
        o.payment_status,
        o.subtotal,
        o.discount_amount,
        o.delivery_charge,
        o.tax_amount,
        o.total_amount,
      ]);
      csv = [headers, ...rows].map((r) => r.map(escapeCsv).join(',')).join('\n');
    }

    return new NextResponse(csv, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="${filename}"`,
      },
    });
  } catch (err) {
    return NextResponse.json({ error: err.message || 'Export failed' }, { status: 403 });
  }
}
