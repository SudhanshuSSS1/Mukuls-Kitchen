import Image from 'next/image';
import { UtensilsCrossed } from 'lucide-react';

export function BrandLogo({
  brandName = 'Mukuls Kitchen',
  logoUrl = null,
  subtitle = null,
  size = 'md',
  dark = false,
}) {
  const iconSize = size === 'sm' ? 'h-8 w-8' : size === 'lg' ? 'h-12 w-12' : 'h-9 w-9';
  const textSize = size === 'sm' ? 'text-base' : size === 'lg' ? 'text-xl sm:text-2xl' : 'text-base sm:text-xl';
  const name = brandName || 'Mukuls Kitchen';
  const parts = name.trim().split(/\s+/);
  const firstPart = parts.slice(0, -1).join(' ');
  const lastPart = parts.length > 1 ? parts[parts.length - 1] : '';

  return (
    <div className="flex items-center gap-2.5 min-w-0">
      {logoUrl ? (
        <Image
          src={logoUrl}
          alt={name}
          width={size === 'lg' ? 48 : 36}
          height={size === 'lg' ? 48 : 36}
          className={`${iconSize} shrink-0 rounded-xl object-cover shadow-sm`}
        />
      ) : (
        <div
          className={`flex ${iconSize} shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-orange-500 to-amber-600 text-white shadow-sm ring-1 ring-orange-600/20`}
        >
          <UtensilsCrossed className={size === 'lg' ? 'h-6 w-6' : 'h-4 w-4 sm:h-5 sm:w-5'} />
        </div>
      )}
      <div className="min-w-0 leading-tight">
        <span className={`block truncate font-extrabold tracking-tight ${textSize} ${dark ? 'text-white' : 'text-foreground'}`}>
          {firstPart ? (
            <>
              <span>{firstPart} </span>
              <span className="text-primary">{lastPart}</span>
            </>
          ) : (
            name
          )}
        </span>
        {subtitle && (
          <span className={`block truncate text-[10px] sm:text-[11px] font-medium ${dark ? 'text-slate-300' : 'text-muted-foreground'}`}>
            {subtitle}
          </span>
        )}
      </div>
    </div>
  );
}
