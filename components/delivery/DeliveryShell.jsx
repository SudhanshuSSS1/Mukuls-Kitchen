'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ClipboardList, LogOut, LayoutDashboard } from 'lucide-react';
import { useAuth } from '@/components/shared/AuthProvider';
import { NotificationBell } from '@/components/shared/NotificationBell';
import { BrandLogo } from '@/components/shared/BrandLogo';
import { Button } from '@/components/ui/button';

export function DeliveryShell({ children, brandName = 'Mukuls Kitchen' }) {
  const pathname = usePathname();
  const { profile, signOut } = useAuth();

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="sticky top-0 z-30 border-b bg-slate-900 text-white">
        <div className="mx-auto flex h-16 max-w-3xl items-center justify-between px-4 gap-2">
          <BrandLogo
            brandName={brandName}
            subtitle={`Rider: ${profile?.full_name || 'Partner'}`}
            size="sm"
            dark
          />

          <div className="flex items-center gap-2">
            <NotificationBell />
            <Button
              variant="ghost"
              size="icon"
              onClick={signOut}
              className="text-slate-300 hover:bg-slate-800 hover:text-white"
              aria-label="Sign out"
            >
              <LogOut className="h-5 w-5" />
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl flex-1 p-4 pb-24">{children}</main>

      {/* Mobile Bottom Nav */}
      <nav className="fixed bottom-0 left-0 right-0 z-30 border-t bg-white shadow-lg">
        <div className="mx-auto grid max-w-3xl grid-cols-2">
          <Link
            href="/delivery/dashboard"
            className={`flex flex-col items-center gap-1 py-3 text-xs font-medium ${
              pathname === '/delivery/dashboard' ? 'text-primary' : 'text-muted-foreground'
            }`}
          >
            <LayoutDashboard className="h-5 w-5" />
            Active Tasks
          </Link>
          <Link
            href="/delivery/orders"
            className={`flex flex-col items-center gap-1 py-3 text-xs font-medium ${
              pathname === '/delivery/orders' ? 'text-primary' : 'text-muted-foreground'
            }`}
          >
            <ClipboardList className="h-5 w-5" />
            Delivery History
          </Link>
        </div>
      </nav>
    </div>
  );
}
