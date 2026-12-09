'use client';

import Link from 'next/link';
import Image from 'next/image';
import { Clock, Plus, Sparkles } from 'lucide-react';
import { useCart } from '@/components/shared/CartProvider';
import { VegBadge } from '@/components/shared/VegBadge';
import { formatCurrency } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';

export function ProductCard({ product }) {
  const { addItem } = useCart();

  const primaryImg =
    product.images?.find((i) => i.is_primary)?.image_url ||
    product.images?.[0]?.image_url ||
    'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=600&auto=format&fit=crop&q=80';

  const hasDiscount =
    product.discount_price !== null &&
    product.discount_price !== undefined &&
    Number(product.discount_price) < Number(product.price);

  const effectivePrice = hasDiscount ? product.discount_price : product.price;
  const hasOptions =
    (product.variants && product.variants.length > 0) ||
    (product.customizations && product.customizations.length > 0);

  return (
    <Card className="group overflow-hidden transition-all duration-200 hover:shadow-md flex flex-col">
      <Link href={`/product/${product.slug}`} className="relative block h-48 w-full overflow-hidden bg-muted">
        <Image
          src={primaryImg}
          alt={product.name}
          fill
          sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 25vw"
          className="object-cover transition-transform duration-300 group-hover:scale-105"
        />
        <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
          {product.is_bestseller && (
            <Badge className="bg-amber-500 text-white border-0 shadow-sm">Bestseller</Badge>
          )}
          {product.is_todays_special && (
            <Badge className="bg-primary text-white border-0 shadow-sm gap-1">
              <Sparkles className="h-3 w-3" /> Today&apos;s Special
            </Badge>
          )}
        </div>
        {hasDiscount && (
          <Badge variant="success" className="absolute right-3 top-3 shadow-sm">
            {Math.round(((product.price - product.discount_price) / product.price) * 100)}% OFF
          </Badge>
        )}
        {!product.is_available && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/55">
            <span className="rounded-full bg-white px-3 py-1 text-xs font-bold text-slate-900">
              Currently Unavailable
            </span>
          </div>
        )}
      </Link>

      <CardContent className="flex flex-1 flex-col justify-between p-4 space-y-3">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <VegBadge isVeg={product.is_veg} />
              <Link
                href={`/product/${product.slug}`}
                className="truncate font-semibold text-base hover:text-primary"
              >
                {product.name}
              </Link>
            </div>
          </div>

          <p className="line-clamp-2 text-xs text-muted-foreground">
            {product.description}
          </p>

          <div className="flex items-center gap-2 text-[11px] text-muted-foreground pt-0.5">
            <Clock className="h-3.5 w-3.5 text-primary" />
            <span>{product.prep_time_mins || 20} mins</span>
            {product.category?.name && (
              <>
                <span>•</span>
                <span>{product.category.name}</span>
              </>
            )}
          </div>
        </div>

        <div className="flex items-center justify-between pt-2 border-t">
          <div className="flex items-baseline gap-1.5">
            <span className="text-base font-bold text-foreground">
              {formatCurrency(effectivePrice)}
            </span>
            {hasDiscount && (
              <span className="text-xs text-muted-foreground line-through">
                {formatCurrency(product.price)}
              </span>
            )}
          </div>

          {!product.is_available ? (
            <Button size="sm" variant="outline" disabled>
              Unavailable
            </Button>
          ) : hasOptions ? (
            <Button asChild size="sm" variant="outline" className="border-primary text-primary hover:bg-primary hover:text-white">
              <Link href={`/product/${product.slug}`}>Customize</Link>
            </Button>
          ) : (
            <Button
              size="sm"
              className="gap-1"
              onClick={() => addItem({ product, quantity: 1 })}
            >
              <Plus className="h-3.5 w-3.5" /> Add
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
