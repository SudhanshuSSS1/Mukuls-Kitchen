'use client';

import { useState } from 'react';
import Image from 'next/image';
import { Clock, Heart, Minus, Plus, ShoppingBag, Star, AlertCircle } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/components/shared/AuthProvider';
import { useCart } from '@/components/shared/CartProvider';
import { toggleWishlistAction, submitReviewAction } from '@/actions/customer';
import { VegBadge } from '@/components/shared/VegBadge';
import { ProductCard } from '@/components/store/ProductCard';
import { formatCurrency } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { Card, CardContent } from '@/components/ui/card';

export function ProductDetailClient({ product, related = [], initialWishlisted = false }) {
  const { user } = useAuth();
  const { addItem } = useCart();

  const images =
    product.images && product.images.length > 0
      ? product.images
      : [{ id: 'default', image_url: 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=800&auto=format&fit=crop&q=80' }];

  const [activeImage, setActiveImage] = useState(images[0].image_url);
  const [selectedVariant, setSelectedVariant] = useState(
    product.variants?.find((v) => v.is_available) || null
  );
  const [selectedCustomizations, setSelectedCustomizations] = useState([]);
  const [quantity, setQuantity] = useState(1);
  const [wishlisted, setWishlisted] = useState(initialWishlisted);

  // Review state
  const [reviews, setReviews] = useState(product.reviews || []);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  const basePrice =
    product.discount_price !== null && product.discount_price !== undefined
      ? Number(product.discount_price)
      : Number(product.price);
  const variantDelta = Number(selectedVariant?.price_delta || 0);
  const customDelta = selectedCustomizations.reduce(
    (s, c) => s + Number(c.price_delta || 0),
    0
  );
  const unitPrice = +(basePrice + variantDelta + customDelta).toFixed(2);

  // Group customizations by group_name
  const customGroups = (product.customizations || []).reduce((acc, c) => {
    if (!c.is_available) return acc;
    if (!acc[c.group_name]) acc[c.group_name] = [];
    acc[c.group_name].push(c);
    return acc;
  }, {});

  const toggleCustom = (option) => {
    setSelectedCustomizations((prev) => {
      const exists = prev.some((c) => c.id === option.id);
      if (exists) return prev.filter((c) => c.id !== option.id);
      return [...prev, option];
    });
  };

  const handleWishlist = async () => {
    if (!user) {
      toast.error('Please sign in to save items to your wishlist.');
      return;
    }
    try {
      const res = await toggleWishlistAction(product.id);
      setWishlisted(res.wishlisted);
      toast.success(res.wishlisted ? 'Saved to wishlist' : 'Removed from wishlist');
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleReviewSubmit = async (e) => {
    e.preventDefault();
    if (!user) {
      toast.error('Please sign in to submit a review.');
      return;
    }
    setSubmittingReview(true);
    try {
      const created = await submitReviewAction({
        productId: product.id,
        rating,
        comment,
      });
      setReviews((prev) => [
        { ...created, user: { full_name: user.user_metadata?.full_name || 'You' } },
        ...prev,
      ]);
      setComment('');
      toast.success('Thank you for your review!');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSubmittingReview(false);
    }
  };

  return (
    <div className="container py-8 space-y-14">
      <div className="grid grid-cols-1 gap-10 lg:grid-cols-2">
        {/* Image Gallery */}
        <div className="space-y-3">
          <div className="relative h-80 sm:h-[420px] w-full overflow-hidden rounded-2xl border bg-muted">
            <Image src={activeImage} alt={product.name} fill className="object-cover" />
            {!product.is_available && (
              <div className="absolute inset-0 flex items-center justify-center bg-black/50">
                <Badge className="bg-white text-slate-900 text-sm px-4 py-1.5">
                  Currently Out of Stock
                </Badge>
              </div>
            )}
          </div>
          {images.length > 1 && (
            <div className="flex gap-2 overflow-x-auto">
              {images.map((img) => (
                <button
                  key={img.id}
                  onClick={() => setActiveImage(img.image_url)}
                  className={`relative h-16 w-16 overflow-hidden rounded-lg border-2 ${
                    activeImage === img.image_url ? 'border-primary' : 'border-transparent'
                  }`}
                >
                  <Image src={img.image_url} alt={product.name} fill className="object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Details & Customizer */}
        <div className="space-y-6">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <VegBadge isVeg={product.is_veg} size="lg" />
                {product.category?.name && (
                  <Badge variant="secondary">{product.category.name}</Badge>
                )}
              </div>
              <Button variant="ghost" size="icon" onClick={handleWishlist} aria-label="Wishlist">
                <Heart
                  className={`h-5 w-5 ${wishlisted ? 'fill-rose-500 text-rose-500' : 'text-muted-foreground'}`}
                />
              </Button>
            </div>
            <h1 className="text-3xl font-bold tracking-tight">{product.name}</h1>
            <p className="text-sm text-muted-foreground leading-relaxed">{product.description}</p>
          </div>

          <div className="flex items-center gap-4">
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-extrabold text-primary">
                {formatCurrency(unitPrice)}
              </span>
              {product.discount_price && (
                <span className="text-base text-muted-foreground line-through">
                  {formatCurrency(Number(product.price) + variantDelta)}
                </span>
              )}
            </div>
            <span className="flex items-center gap-1.5 text-sm text-muted-foreground">
              <Clock className="h-4 w-4 text-primary" /> {product.prep_time_mins || 20} mins prep
            </span>
          </div>

          {/* Variants */}
          {product.variants && product.variants.length > 0 && (
            <div className="space-y-2">
              <p className="text-sm font-semibold">Choose Portion / Size</p>
              <div className="flex flex-wrap gap-2">
                {product.variants.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    disabled={!v.is_available}
                    onClick={() => setSelectedVariant(v)}
                    className={`rounded-lg border px-4 py-2 text-sm font-medium transition-all ${
                      selectedVariant?.id === v.id
                        ? 'border-primary bg-primary/10 text-primary'
                        : 'hover:border-primary/50'
                    }`}
                  >
                    {v.name}{' '}
                    {Number(v.price_delta) > 0 && `(+${formatCurrency(v.price_delta)})`}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Customizations */}
          {Object.entries(customGroups).map(([groupName, options]) => (
            <div key={groupName} className="space-y-2 rounded-xl border p-4">
              <p className="text-sm font-semibold">{groupName}</p>
              <div className="space-y-2">
                {options.map((opt) => {
                  const checked = selectedCustomizations.some((c) => c.id === opt.id);
                  return (
                    <label
                      key={opt.id}
                      className="flex cursor-pointer items-center justify-between text-sm"
                    >
                      <span className="flex items-center gap-2.5">
                        <Checkbox checked={checked} onCheckedChange={() => toggleCustom(opt)} />
                        <span>{opt.option_name}</span>
                      </span>
                      <span className="text-muted-foreground">
                        {Number(opt.price_delta) > 0
                          ? `+${formatCurrency(opt.price_delta)}`
                          : 'Free'}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          ))}

          {/* Ingredients & Allergens */}
          {(product.ingredients_info || product.allergens) && (
            <div className="rounded-xl bg-muted/40 p-4 text-xs space-y-1.5">
              {product.ingredients_info && (
                <p>
                  <strong>Key Ingredients:</strong> {product.ingredients_info}
                </p>
              )}
              {product.allergens && (
                <p className="flex items-center gap-1.5 text-amber-700">
                  <AlertCircle className="h-3.5 w-3.5" />
                  <strong>Allergens:</strong> {product.allergens}
                </p>
              )}
            </div>
          )}

          {/* Quantity & Add to Cart */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-3 pt-2">
            <div className="flex items-center justify-between sm:justify-start rounded-lg border bg-background px-2 sm:px-0">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
              >
                <Minus className="h-4 w-4" />
              </Button>
              <span className="w-10 text-center font-semibold">{quantity}</span>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => setQuantity((q) => q + 1)}
              >
                <Plus className="h-4 w-4" />
              </Button>
            </div>

            <Button
              size="lg"
              className="flex-1 gap-2"
              disabled={!product.is_available}
              onClick={() =>
                addItem({
                  product,
                  variant: selectedVariant,
                  customizations: selectedCustomizations,
                  quantity,
                })
              }
            >
              <ShoppingBag className="h-5 w-5" />
              {product.is_available
                ? `Add to Cart • ${formatCurrency(unitPrice * quantity)}`
                : 'Currently Unavailable'}
            </Button>
          </div>
        </div>
      </div>

      {/* Reviews Section */}
      <section className="grid grid-cols-1 gap-8 lg:grid-cols-3 border-t pt-10">
        <div className="space-y-4">
          <h2 className="text-xl font-bold">Leave a Review</h2>
          <form onSubmit={handleReviewSubmit} className="space-y-3 rounded-xl border bg-card p-4">
            <div className="flex items-center gap-1">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setRating(star)}
                  className="p-0.5"
                >
                  <Star
                    className={`h-6 w-6 ${
                      star <= rating ? 'fill-amber-400 text-amber-400' : 'text-slate-300'
                    }`}
                  />
                </button>
              ))}
            </div>
            <Textarea
              rows={3}
              required
              placeholder="How was the taste, packaging, and portion size?"
              value={comment}
              onChange={(e) => setComment(e.target.value)}
            />
            <Button type="submit" disabled={submittingReview} className="w-full">
              {submittingReview ? 'Submitting...' : 'Submit Review'}
            </Button>
          </form>
        </div>

        <div className="lg:col-span-2 space-y-4">
          <h2 className="text-xl font-bold">Customer Reviews ({reviews.length})</h2>
          {reviews.length === 0 ? (
            <p className="text-sm text-muted-foreground">No reviews yet for this dish.</p>
          ) : (
            <div className="space-y-3">
              {reviews.map((r) => (
                <Card key={r.id}>
                  <CardContent className="p-4 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-sm">
                        {r.user?.full_name || 'Customer'}
                      </span>
                      <div className="flex text-amber-500">
                        {Array.from({ length: r.rating }).map((_, i) => (
                          <Star key={i} className="h-3.5 w-3.5 fill-current" />
                        ))}
                      </div>
                    </div>
                    <p className="text-sm text-muted-foreground">{r.comment}</p>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Related Dishes */}
      {related.length > 0 && (
        <section className="space-y-5 border-t pt-10">
          <h2 className="text-2xl font-bold">You Might Also Like</h2>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {related.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
