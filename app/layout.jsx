import './globals.css';
import { Toaster } from 'sonner';
import { AuthProvider } from '@/components/shared/AuthProvider';
import { CartProvider } from '@/components/shared/CartProvider';
import { getCurrentUserWithProfile } from '@/lib/services/auth';
import { getBusinessSettings } from '@/lib/data/store';

export async function generateMetadata() {
  const { settings } = await getBusinessSettings();
  const brand = settings?.brand_name || 'Mukuls Kitchen';
  return {
    title: {
      default: `${brand} | Fresh Food Delivered Hot`,
      template: `%s | ${brand}`,
    },
    description:
      settings?.tagline ||
      'Order fresh chef-crafted meals online with fast doorstep delivery or kitchen pickup.',
    openGraph: {
      title: `${brand} — Online Food Ordering`,
      description:
        settings?.tagline ||
        'Order fresh chef-crafted meals online with fast doorstep delivery or kitchen pickup.',
      type: 'website',
    },
  };
}

export default async function RootLayout({ children }) {
  const { user, profile } = await getCurrentUserWithProfile();

  return (
    <html lang="en">
      <body className="min-h-screen bg-background font-sans text-foreground">
        <AuthProvider initialUser={user} initialProfile={profile}>
          <CartProvider>
            {children}
            <Toaster position="top-right" richColors closeButton />
          </CartProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
