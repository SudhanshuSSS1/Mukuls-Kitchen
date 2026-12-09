export function VegBadge({ isVeg, size = 'sm' }) {
  const boxClass = size === 'lg' ? 'h-5 w-5 p-0.5' : 'h-4 w-4 p-[2px]';
  const dotClass = size === 'lg' ? 'h-2.5 w-2.5' : 'h-2 w-2';
  return (
    <span
      title={isVeg ? 'Vegetarian' : 'Non-Vegetarian'}
      className={`inline-flex items-center justify-center rounded-[4px] border-2 ${
        isVeg ? 'border-emerald-600' : 'border-rose-600'
      } ${boxClass}`}
    >
      <span
        className={`rounded-full ${isVeg ? 'bg-emerald-600' : 'bg-rose-600'} ${dotClass}`}
      />
    </span>
  );
}
