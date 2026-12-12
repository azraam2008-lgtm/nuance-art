import { BRAND } from '@/lib/brand';

export function BrandMark({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <defs>
        <linearGradient id="kervan-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#14857B" />
          <stop offset="1" stopColor="#0B4F4A" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="9" fill="url(#kervan-g)" />
      <path d="M11 8v16M22 8l-8.5 8L22 24" fill="none" stroke="#FFFFFF" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="23.5" cy="23.5" r="2.6" fill="#F4845F" />
    </svg>
  );
}

export function BrandName({ light }: { light?: boolean }) {
  return (
    <div className="leading-tight">
      <div className={`font-semibold tracking-tight ${light ? 'text-white' : 'text-slate-900'}`}>{BRAND.name}</div>
      <div className={`text-xs ${light ? 'text-slate-400' : 'text-slate-500'}`}>{BRAND.short}</div>
    </div>
  );
}

/** Panelin içinde: firmanın baş harfiyle logo (ürün logosu yerine) */
/** color verilmezse mağazanın vurgu rengini kullanır */
export function StoreMark({ name, size = 34, color }: { name: string; size?: number; color?: string }) {
  const letter = (name.trim()[0] ?? 'M').toLocaleUpperCase('tr');
  return (
    <div style={{ width: size, height: size, fontSize: size * 0.45, ...(color ? { background: color } : {}) }} className="shrink-0 rounded-[9px] bg-indigo-600 text-white font-bold grid place-items-center" aria-hidden="true">{letter}</div>
  );
}
