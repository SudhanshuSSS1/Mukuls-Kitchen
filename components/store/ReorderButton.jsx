'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { RotateCw } from 'lucide-react';
import { toast } from 'sonner';
import { useCart } from '@/components/shared/CartProvider';
import { createClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';

export function ReorderButton({ items = [] }) {
  const { addItem } = useCart();
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const supabase = createClient();

  const handleReorder = async () => {
    if (!supabase || items.length === 0) return;
    setLoading(true);
    try {
      const productIds = items.map((i) => i.product_id).filter(Boolean);
      const { data: products } = await supabase
        .from('products')
        .select('*, images:product_images(image_url, is_primary)')
        .in('id', productIds);

      const prodMap = new Map((products || []).map((p) => [p.id, p]));
      let addedCount = 0;

      for (const item of items) {
        const product = prodMap.get(item.product_id);
        if (product && product.is_available) {
          await addItem({
            product,
            customizations: item.customizations || [],
            quantity: item.quantity,
          });
          addedCount++;
        }
      }

      if (addedCount > 0) {
        router.push('/cart');
      } else {
        toast.error('Items from this order are currently unavailable.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <Button size="sm" variant="outline" onClick={handleReorder} disabled={loading} className="gap-1.5">
      <RotateCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
      Reorder
    </Button>
  );
}
