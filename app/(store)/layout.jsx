import { StoreNavbar } from '@/components/shared/StoreNavbar';
import { StoreFooter } from '@/components/shared/StoreFooter';
import { getBusinessSettings } from '@/lib/data/store';

export default async function StoreLayout({ children }) {
  const { settings, configured } = await getBusinessSettings();

  return (
    <div className="flex min-h-screen flex-col">
      {!configured && (
        <div className="bg-amber-500 px-4 py-2 text-center text-xs font-medium text-white">
          Supabase environment variables are not configured yet. Add your credentials to <code>.env.local</code> and run the SQL migrations in <code>supabase/</code> to enable live database operations.
        </div>
      )}
      <StoreNavbar settings={settings} />
      <main className="flex-1">{children}</main>
      <StoreFooter settings={settings} />
    </div>
  );
}
