import { Star } from 'lucide-react';

/** Five stars filled up to `value`, for the eye. The number beside them is for screen readers. */
export function Stars({ value, size = 16 }: { value: number; size?: number }) {
  const row = (fill: string) => [1, 2, 3, 4, 5].map((n) => <Star key={n} size={size} strokeWidth={0} fill={fill} className="shrink-0" />);
  return (
    <span aria-hidden className="relative inline-flex">
      <span className="flex text-ink/15">{row('currentColor')}</span>
      <span className="absolute inset-y-0 left-0 flex overflow-hidden text-ink" style={{ width: `${(value / 5) * 100}%` }}>{row('currentColor')}</span>
    </span>
  );
}
