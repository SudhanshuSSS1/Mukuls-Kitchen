import { format } from 'date-fns';
import { requireDeliveryPartner } from '@/lib/services/auth';
import { formatCurrency, DELIVERY_STATUS_LABELS } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';

export const dynamic = 'force-dynamic';

export default async function DeliveryHistoryPage() {
  const { partner, adminClient, supabase } = await requireDeliveryPartner();
  const db = adminClient || supabase;

  let deliveries = [];
  if (partner) {
    const { data } = await db
      .from('deliveries')
      .select('*, order:orders(order_number, customer_name, total_amount, payment_method, payment_status)')
      .eq('delivery_partner_id', partner.id)
      .order('assigned_at', { ascending: false })
      .limit(50);
    deliveries = data || [];
  }

  return (
    <div className="space-y-4">
      <h2 className="text-lg font-bold">Delivery History</h2>
      {deliveries.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            No deliveries recorded yet.
          </CardContent>
        </Card>
      ) : (
        deliveries.map((d) => (
          <Card key={d.id}>
            <CardContent className="p-4 flex items-center justify-between text-sm">
              <div>
                <p className="font-semibold">{d.order?.order_number}</p>
                <p className="text-xs text-muted-foreground">
                  {d.order?.customer_name} • {format(new Date(d.assigned_at), 'dd MMM, hh:mm a')}
                </p>
              </div>
              <div className="text-right space-y-1">
                <p className="font-bold">{formatCurrency(d.order?.total_amount)}</p>
                <Badge variant={d.status === 'delivered' ? 'success' : d.status === 'failed' ? 'destructive' : 'secondary'}>
                  {DELIVERY_STATUS_LABELS[d.status] || d.status}
                </Badge>
              </div>
            </CardContent>
          </Card>
        ))
      )}
    </div>
  );
}
