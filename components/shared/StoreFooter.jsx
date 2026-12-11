import Link from 'next/link';
import { Phone, Mail, MapPin, Clock } from 'lucide-react';
import { BrandLogo } from '@/components/shared/BrandLogo';

export function StoreFooter({ settings }) {
  const brandName = settings?.brand_name || 'Mukuls Kitchen';
  const social = settings?.social_links || {};

  return (
    <footer className="border-t bg-card text-card-foreground mt-16">
      <div className="container py-10 sm:py-12 grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-3">
          <BrandLogo brandName={brandName} logoUrl={settings?.logo_url} />
          <p className="text-sm text-muted-foreground leading-relaxed">
            {settings?.tagline || 'Freshly prepared gourmet meals delivered directly from our kitchen to your doorstep.'}
          </p>
        </div>

        <div className="space-y-2.5 text-sm">
          <h4 className="font-semibold">Quick Links</h4>
          <ul className="space-y-1.5 text-muted-foreground">
            <li><Link href="/menu" className="hover:text-primary">Browse Menu</Link></li>
            <li><Link href="/cart" className="hover:text-primary">Your Cart</Link></li>
            <li><Link href="/orders" className="hover:text-primary">Track Order</Link></li>
            <li><Link href="/account" className="hover:text-primary">My Account</Link></li>
            <li><Link href="/owner/login" className="hover:text-primary">Owner Portal</Link></li>
            <li><Link href="/delivery/login" className="hover:text-primary">Delivery Partner Portal</Link></li>
          </ul>
        </div>

        <div className="space-y-2.5 text-sm">
          <h4 className="font-semibold">Kitchen Hours & Location</h4>
          <div className="space-y-2 text-muted-foreground">
            <p className="flex items-start gap-2">
              <MapPin className="h-4 w-4 mt-0.5 shrink-0 text-primary" />
              <span>{settings?.address}, {settings?.city} - {settings?.pincode}</span>
            </p>
            <p className="flex items-center gap-2">
              <Clock className="h-4 w-4 shrink-0 text-primary" />
              <span>Daily: {settings?.opening_hours} – {settings?.closing_hours}</span>
            </p>
          </div>
        </div>

        <div className="space-y-2.5 text-sm">
          <h4 className="font-semibold">Contact & Social</h4>
          <div className="space-y-2 text-muted-foreground">
            <p className="flex items-center gap-2">
              <Phone className="h-4 w-4 shrink-0 text-primary" />
              <a href={`tel:${settings?.phone}`} className="hover:text-primary">{settings?.phone}</a>
            </p>
            <p className="flex items-center gap-2">
              <Mail className="h-4 w-4 shrink-0 text-primary" />
              <a href={`mailto:${settings?.email}`} className="hover:text-primary">{settings?.email}</a>
            </p>
            <div className="flex items-center gap-3 pt-1">
              {social.instagram && (
                <a href={social.instagram} target="_blank" rel="noreferrer" className="text-xs font-medium text-primary hover:underline">
                  Instagram
                </a>
              )}
              {social.facebook && (
                <a href={social.facebook} target="_blank" rel="noreferrer" className="text-xs font-medium text-primary hover:underline">
                  Facebook
                </a>
              )}
              {social.twitter && (
                <a href={social.twitter} target="_blank" rel="noreferrer" className="text-xs font-medium text-primary hover:underline">
                  X / Twitter
                </a>
              )}
            </div>
          </div>
        </div>
      </div>
      <div className="border-t py-4 text-center text-xs text-muted-foreground">
        © {new Date().getFullYear()} {brandName}. All rights reserved.
      </div>
    </footer>
  );
}
