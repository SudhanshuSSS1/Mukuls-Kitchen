import Link from 'next/link';
import { Button } from '@/components/ui/button';

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4 text-center space-y-4">
      <h1 className="text-5xl font-extrabold text-primary">404</h1>
      <h2 className="text-xl font-bold">Page Not Found</h2>
      <p className="max-w-md text-sm text-muted-foreground">
        The dish or page you are looking for could not be found.
      </p>
      <div className="flex gap-3">
        <Button asChild>
          <Link href="/">Go Home</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/menu">Browse Menu</Link>
        </Button>
      </div>
    </div>
  );
}
