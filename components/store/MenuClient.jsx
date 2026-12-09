'use client';

import { useState, useMemo } from 'react';
import { Search, SlidersHorizontal } from 'lucide-react';
import { ProductCard } from '@/components/store/ProductCard';
import { EmptyState } from '@/components/shared/EmptyState';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

export function MenuClient({
  initialProducts = [],
  categories = [],
  initialCategory = '',
  initialQuery = '',
}) {
  const [selectedCategory, setSelectedCategory] = useState(initialCategory || 'all');
  const [search, setSearch] = useState(initialQuery || '');
  const [dietFilter, setDietFilter] = useState('all'); // all | veg | non-veg
  const [maxPrice, setMaxPrice] = useState('all');
  const [sortBy, setSortBy] = useState('popular');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    let list = initialProducts.filter((p) => {
      if (selectedCategory !== 'all' && p.category?.slug !== selectedCategory) return false;
      if (dietFilter === 'veg' && !p.is_veg) return false;
      if (dietFilter === 'non-veg' && p.is_veg) return false;
      const effective = Number(p.discount_price ?? p.price);
      if (maxPrice !== 'all' && effective > Number(maxPrice)) return false;
      if (
        q &&
        !p.name.toLowerCase().includes(q) &&
        !(p.description || '').toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });

    if (sortBy === 'price_asc') {
      list = [...list].sort(
        (a, b) => Number(a.discount_price ?? a.price) - Number(b.discount_price ?? b.price)
      );
    } else if (sortBy === 'price_desc') {
      list = [...list].sort(
        (a, b) => Number(b.discount_price ?? b.price) - Number(a.discount_price ?? a.price)
      );
    } else {
      list = [...list].sort((a, b) => (b.popularity_score || 0) - (a.popularity_score || 0));
    }

    return list;
  }, [initialProducts, selectedCategory, search, dietFilter, maxPrice, sortBy]);

  return (
    <div className="container py-8 space-y-6">
      <div className="space-y-2">
        <h1 className="text-3xl font-bold tracking-tight">Our Food Menu</h1>
        <p className="text-sm text-muted-foreground">
          Freshly cooked dishes available for doorstep delivery & kitchen pickup.
        </p>
      </div>

      {/* Category Filter Pills */}
      <div className="flex gap-2 overflow-x-auto no-scrollbar pb-2">
        <Button
          size="sm"
          variant={selectedCategory === 'all' ? 'default' : 'outline'}
          onClick={() => setSelectedCategory('all')}
          className="shrink-0 rounded-full"
        >
          All Categories
        </Button>
        {categories.map((cat) => (
          <Button
            key={cat.id}
            size="sm"
            variant={selectedCategory === cat.slug ? 'default' : 'outline'}
            onClick={() => setSelectedCategory(cat.slug)}
            className="shrink-0 rounded-full"
          >
            {cat.name}
          </Button>
        ))}
      </div>

      {/* Search & Filters Bar */}
      <div className="grid grid-cols-1 gap-3 rounded-xl border bg-card p-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="relative">
          <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search dishes..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>

        <Select value={dietFilter} onValueChange={setDietFilter}>
          <SelectTrigger>
            <SelectValue placeholder="Dietary Preference" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All (Veg & Non-Veg)</SelectItem>
            <SelectItem value="veg">Pure Veg Only</SelectItem>
            <SelectItem value="non-veg">Non-Veg Only</SelectItem>
          </SelectContent>
        </Select>

        <Select value={maxPrice} onValueChange={setMaxPrice}>
          <SelectTrigger>
            <SelectValue placeholder="Price Range" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Any Price</SelectItem>
            <SelectItem value="200">Under ₹200</SelectItem>
            <SelectItem value="300">Under ₹300</SelectItem>
            <SelectItem value="400">Under ₹400</SelectItem>
          </SelectContent>
        </Select>

        <Select value={sortBy} onValueChange={setSortBy}>
          <SelectTrigger>
            <SlidersHorizontal className="h-4 w-4 mr-2 text-muted-foreground" />
            <SelectValue placeholder="Sort By" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="popular">Popularity</SelectItem>
            <SelectItem value="price_asc">Price: Low to High</SelectItem>
            <SelectItem value="price_desc">Price: High to Low</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Product Grid */}
      {filtered.length === 0 ? (
        <EmptyState
          title="No matching dishes found"
          description="Try clearing your search or adjusting the category and price filters."
        />
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {filtered.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}
    </div>
  );
}
