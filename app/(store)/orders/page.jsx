import Link from 'next/link';
import { redirect } from 'next/navigation';
import { format } from 'date-fns';
import { ClipboardList, ArrowRight } from 'lucide-react';
import { getCurrentUserWithProfile } from '@/lib/services/auth';
import { formatCurrency, ORDER_STATUS_COLORS, ORDER_STATUS_LABELS, PAYMENT_STATUS_COLORS } from '@/lib/utils';
import { EmptyState } from '@/components/shared/EmptyState';
import { ReorderButton } from '@/components/store/ReorderButton';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';

export const dynamic = 'force-dynamic';

export default async function MyOrdersPage() {
  const { user, supabase } = await getCurrentUserWithProfile();
  if (!user) redirect('/login?next=/orders');

  const { data: orders } = await supabase
    .from('orders')
    .select('*, items:order_items(*)')
    .eq('customer_id', user.id)
    .order('created_at', { ascending: false });

  const list = orders || [];

  return (
    <div className="container py-8 space-y-6 max-w-4xl">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">My Orders</h1>
        <p className="text-sm text-muted-foreground">Track live progress or reorder past favorites</p>
      </div>

      {list.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title="No orders yet"
          description="You haven't placed an order yet. Explore our fresh menu to get started!"
          actionHref="/menu"
          actionLabel="Order Now"
        />
      ) : (
        <div className="space-y-4">
          {list.map((order) => (
            <Card key={order.id}>
              <CardContent className="p-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold">{order.order_number}</span>
                    <Badge className={ORDER_STATUS_COLORS[order.status] || ''}>
                      {ORDER_STATUS_LABELS[order.status] || order.status}
                    </Badge>
                    <Badge className={PAYMENT_STATUS_COLORS[order.payment_status] || ''}>
                      {order.payment_method.toUpperCase()} • {order.payment_status}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {format(new Date(order.created_at), 'dd MMM yyyy, hh:mm a')} •{' '}
                    <span className="capitalize">{order.order_type}</span>
                  </p>
                  <p className="text-sm text-foreground">
                    {(order.items || []).map((i) => `${i.quantity}× ${i.product_name}`).join(', ')}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <span className="mr-2 text-lg font-bold">{formatCurrency(order.total_amount)}</span>
                  <ReorderButton items={order.items} />
                  <Button asChild size="sm" className="gap-1">
                    <Link href={`/orders/${order.id}`}>
                      Track <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
