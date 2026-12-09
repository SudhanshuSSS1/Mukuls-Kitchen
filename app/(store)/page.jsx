import Link from 'next/link';
import Image from 'next/image';
import {
  Search,
  ArrowRight,
  Flame,
  Star,
  Clock,
  ShieldCheck,
  Truck,
  Sparkles,
  Phone,
  MapPin,
} from 'lucide-react';
import {
  getBusinessSettings,
  getActiveCategories,
  getMenuProducts,
  getLatestReviews,
} from '@/lib/data/store';
import { createClient, isSupabaseConfigured } from '@/lib/supabase/server';
import { ProductCard } from '@/components/store/ProductCard';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const [{ settings }, categories, products, reviews] = await Promise.all([
    getBusinessSettings(),
    getActiveCategories(),
    getMenuProducts({ sort: 'popular' }),
    getLatestReviews(6),
  ]);

  let activeCoupons = [];
  if (isSupabaseConfigured()) {
    const supabase = await createClient();
    const { data } = await supabase
      .from('coupons')
      .select('id, code, description')
      .eq('is_active', true)
      .limit(3);
    activeCoupons = data || [];
  }

  const bestsellers = products.filter((p) => p.is_bestseller).slice(0, 4);
  const todaysSpecials = products.filter((p) => p.is_todays_special).slice(0, 4);
  const recommended = products.filter((p) => p.is_featured).slice(0, 4);

  return (
    <div className="space-y-16 pb-8">
      {/* Hero Banner */}
      <section className="relative overflow-hidden bg-gradient-to-br from-orange-50 via-amber-50/70 to-background border-b">
        <div className="container py-12 md:py-20 grid grid-cols-1 gap-10 lg:grid-cols-2 lg:items-center">
          <div className="space-y-6">
            <Badge className="bg-primary/10 text-primary hover:bg-primary/15 border-primary/20 px-3 py-1">
              {settings.is_open ? '🟢 Kitchen Open Now' : '🔴 Currently Closed'} • {settings.opening_hours} – {settings.closing_hours}
            </Badge>

            <h1 className="text-3xl font-extrabold tracking-tight sm:text-5xl lg:text-[54px] leading-[1.1]">
              {settings.brand_name}
              <span className="block text-primary mt-1 text-xl sm:text-3xl font-bold">
                {settings.tagline || 'Freshly Cooked. Delivered Piping Hot.'}
              </span>
            </h1>

            <p className="max-w-lg text-sm sm:text-base text-muted-foreground leading-relaxed">
              Crafted fresh to order in our hygienic cloud kitchen with authentic spices, farm-fresh ingredients, and fast doorstep delivery.
            </p>

            {/* Quick Search Form */}
            <form action="/menu" method="GET" className="flex flex-col sm:flex-row max-w-md gap-2">
              <div className="relative flex-1">
                <Search className="absolute left-3.5 top-3 h-4 w-4 text-muted-foreground" />
                <Input
                  name="q"
                  placeholder="Search biryani, pizza, paneer..."
                  className="h-11 pl-10 bg-white shadow-sm"
                />
              </div>
              <Button type="submit" size="lg" className="h-11 px-6 w-full sm:w-auto">
                Find Food
              </Button>
            </form>

            <div className="flex flex-wrap gap-6 pt-2 text-xs sm:text-sm text-muted-foreground">
              <span className="flex items-center gap-1.5">
                <Clock className="h-4 w-4 text-primary" /> 25-35 min delivery
              </span>
              <span className="flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-primary" /> 100% Hygienic Kitchen
              </span>
              <span className="flex items-center gap-1.5">
                <Truck className="h-4 w-4 text-primary" /> Free delivery over ₹{settings.free_delivery_above}
              </span>
            </div>
          </div>

          <div className="relative h-72 sm:h-96 lg:h-[420px] w-full overflow-hidden rounded-3xl shadow-2xl border-4 border-white">
            <Image
              src={
                settings.banner_url ||
                'https://images.unsplash.com/photo-1504674900247-0877df9cc836?w=1200&auto=format&fit=crop&q=80'
              }
              alt={settings.brand_name}
              fill
              priority
              className="object-cover"
            />
          </div>
        </div>
      </section>

      {/* Special Offers Banner */}
      {activeCoupons.length > 0 && (
        <section className="container">
          <div className="rounded-2xl bg-gradient-to-r from-orange-600 to-amber-500 p-6 text-white shadow-lg">
            <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
              <div>
                <h2 className="text-xl font-bold flex items-center gap-2">
                  <Sparkles className="h-5 w-5" /> Special Offers & Kitchen Deals
                </h2>
                <p className="text-sm text-orange-100 mt-1">
                  Apply these promo codes at cart or checkout for instant savings.
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                {activeCoupons.map((c) => (
                  <div
                    key={c.id}
                    className="rounded-xl bg-white/15 backdrop-blur px-4 py-2 border border-white/25"
                  >
                    <p className="font-mono font-bold tracking-wider text-sm">{c.code}</p>
                    <p className="text-[11px] text-orange-50">{c.description}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Browse by Category */}
      <section className="container space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-bold tracking-tight">Browse by Category</h2>
            <p className="text-sm text-muted-foreground">Explore our freshly cooked menu sections</p>
          </div>
          <Button asChild variant="ghost" className="gap-1 text-primary">
            <Link href="/menu">
              Full Menu <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
        </div>

        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-8">
          {categories.map((cat) => (
            <Link
              key={cat.id}
              href={`/menu?category=${cat.slug}`}
              className="group flex flex-col items-center gap-2.5 rounded-2xl border bg-card p-3 text-center transition-all hover:border-primary hover:shadow-md"
            >
              <div className="relative h-16 w-16 overflow-hidden rounded-full bg-muted">
                {cat.image_url && (
                  <Image
                    src={cat.image_url}
                    alt={cat.name}
                    fill
                    className="object-cover transition-transform group-hover:scale-110"
                  />
                )}
              </div>
              <span className="text-xs sm:text-sm font-semibold group-hover:text-primary">
                {cat.name}
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* Best-Selling Dishes */}
      {bestsellers.length > 0 && (
        <section className="container space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-2xl font-bold tracking-tight flex items-center gap-2">
                <Flame className="h-6 w-6 text-primary" /> Best-Selling Dishes
              </h2>
              <p className="text-sm text-muted-foreground">Customer favorites ordered every day</p>
            </div>
            <Button asChild variant="outline" size="sm">
              <Link href="/menu">View All</Link>
            </Button>
          </div>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {bestsellers.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}

      {/* Today's Specials */}
      {todaysSpecials.length > 0 && (
        <section className="container space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-2xl font-bold tracking-tight">Today&apos;s Chef Specials</h2>
              <p className="text-sm text-muted-foreground">Handpicked signatures prepared fresh right now</p>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {todaysSpecials.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}

      {/* Recommended Dishes */}
      {recommended.length > 0 && (
        <section className="container space-y-6">
          <div>
            <h2 className="text-2xl font-bold tracking-tight">Recommended For You</h2>
            <p className="text-sm text-muted-foreground">Popular pairings and crowd-pleasers</p>
          </div>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {recommended.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}

      {/* Customer Reviews */}
      <section className="container space-y-6">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">What Customers Say</h2>
          <p className="text-sm text-muted-foreground">Verified ratings from recent diners</p>
        </div>
        {reviews.length === 0 ? (
          <Card>
            <CardContent className="py-8 text-center text-sm text-muted-foreground">
              Order a dish and be the first to leave a review!
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {reviews.map((rev) => (
              <Card key={rev.id}>
                <CardContent className="p-5 space-y-3">
                  <div className="flex items-center gap-1 text-amber-500">
                    {Array.from({ length: rev.rating }).map((_, idx) => (
                      <Star key={idx} className="h-4 w-4 fill-current" />
                    ))}
                  </div>
                  <p className="text-sm text-muted-foreground">&ldquo;{rev.comment}&rdquo;</p>
                  <div className="pt-1 text-xs">
                    <p className="font-semibold">{rev.user?.full_name || 'Verified Customer'}</p>
                    {rev.product?.name && (
                      <p className="text-muted-foreground">Ordered {rev.product.name}</p>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </section>

      {/* Kitchen Contact & Service Area */}
      <section className="container">
        <Card className="bg-muted/40">
          <CardContent className="p-6 sm:p-8 flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
            <div className="space-y-2">
              <h3 className="text-xl font-bold">Need Help or Bulk Catering?</h3>
              <p className="text-sm text-muted-foreground flex items-center gap-2">
                <MapPin className="h-4 w-4 text-primary" />
                {settings.address}, {settings.city} ({settings.pincode})
              </p>
              <p className="text-sm text-muted-foreground flex items-center gap-2">
                <Phone className="h-4 w-4 text-primary" />
                Call / WhatsApp: {settings.phone}
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Button asChild size="lg">
                <Link href="/menu">Explore Full Menu</Link>
              </Button>
              <Button asChild variant="outline" size="lg">
                <Link href="/orders">Track Active Order</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
