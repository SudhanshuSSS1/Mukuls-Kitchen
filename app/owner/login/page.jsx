'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ShieldCheck, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { createClient } from '@/lib/supabase/client';
import { loginSchema } from '@/lib/validations/schemas';
import { BrandLogo } from '@/components/shared/BrandLogo';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';

function OwnerLoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get('next') || '/admin/dashboard';
  const [submitting, setSubmitting] = useState(false);
  const [authError, setAuthError] = useState('');
  const supabase = createClient();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({ resolver: zodResolver(loginSchema) });

  const onSubmit = async (values) => {
    if (!supabase) {
      toast.error('Supabase is not configured.');
      return;
    }
    setSubmitting(true);
    setAuthError('');
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: values.email.trim().toLowerCase(),
        password: values.password,
      });

      if (error) {
        setAuthError(error.message);
        toast.error(error.message);
        return;
      }

      const { data: profile } = await supabase
        .from('profiles')
        .select('role, is_active')
        .eq('id', data.user.id)
        .single();

      if (!profile || !profile.is_active) {
        await supabase.auth.signOut();
        const msg = 'Account is inactive.';
        setAuthError(msg);
        toast.error(msg);
        return;
      }

      if (profile.role !== 'admin') {
        await supabase.auth.signOut();
        const msg = 'Access denied. This portal is restricted to the Kitchen Owner account.';
        setAuthError(msg);
        toast.error(msg);
        return;
      }

      toast.success('Welcome back, Owner!');
      router.push(nextPath.startsWith('/admin') ? nextPath : '/admin/dashboard');
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-950 px-4 py-12">
      <Card className="w-full max-w-md border-slate-800 bg-slate-900 text-slate-100 shadow-2xl">
        <CardHeader className="text-center space-y-3">
          <Link href="/" className="mx-auto inline-flex justify-center">
            <BrandLogo brandName="Mukuls Kitchen" size="lg" dark />
          </Link>
          <div className="mx-auto inline-flex items-center gap-1.5 rounded-full bg-primary/15 px-3 py-1 text-xs font-medium text-primary">
            <ShieldCheck className="h-3.5 w-3.5" /> Owner / Admin Console
          </div>
          <CardTitle className="text-2xl font-bold">Owner Sign In</CardTitle>
          <CardDescription className="text-slate-400">
            Manage food listings, categories, live orders, inventory, and kitchen settings
          </CardDescription>
        </CardHeader>
        <form onSubmit={handleSubmit(onSubmit)}>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="email" className="text-slate-200">Owner Email</Label>
              <Input
                id="email"
                type="email"
                placeholder="owner@mukulskitchen.com"
                className="bg-slate-800 border-slate-700 text-white"
                {...register('email')}
              />
              {errors.email && <p className="text-xs text-rose-400">{errors.email.message}</p>}
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="password" className="text-slate-200">Password</Label>
                <Link href="/forgot-password" className="text-xs text-primary hover:underline">
                  Forgot password?
                </Link>
              </div>
              <Input
                id="password"
                type="password"
                placeholder="••••••••"
                className="bg-slate-800 border-slate-700 text-white"
                {...register('password')}
              />
              {errors.password && <p className="text-xs text-rose-400">{errors.password.message}</p>}
            </div>
            {authError && (
              <p className="rounded-lg border border-rose-500/40 bg-rose-950/60 px-3 py-2 text-xs text-rose-300">
                {authError}
              </p>
            )}
          </CardContent>
          <CardFooter className="flex flex-col gap-3">
            <Button type="submit" size="lg" className="w-full" disabled={submitting}>
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              Sign In to Owner Console
            </Button>
            <div className="flex w-full items-center justify-between text-xs text-slate-400 pt-1">
              <Link href="/login" className="hover:text-white">
                Customer Sign In
              </Link>
              <Link href="/" className="hover:text-white">
                ← Storefront
              </Link>
            </div>
          </CardFooter>
        </form>
      </Card>
    </div>
  );
}

export default function OwnerLoginPage() {
  return (
    <Suspense fallback={<div className="flex min-h-screen items-center justify-center bg-slate-950 text-white">Loading...</div>}>
      <OwnerLoginForm />
    </Suspense>
  );
}
