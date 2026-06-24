import { useId } from 'react';
import { sparklinePath } from '../format';

interface SparklineProps {
  values: number[];
  className?: string;
  width?: number;
  height?: number;
  filled?: boolean;
  series?: 'cpu' | 'network' | 'disk' | 'transfer';
}

export function Sparkline({ values, className = '', width = 180, height = 34, filled = false, series = 'transfer' }: SparklineProps) {
  const id = useId().replace(/:/g, '');
  const path = sparklinePath(values, width, height);
  const area = `${path} L${width} ${height} L0 ${height} Z`;
  return (
    <svg className={`sparkline sparkline-${series} ${className}`} viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id={`sparklineFill-${id}`} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="currentColor" stopOpacity="0.26" />
          <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
        </linearGradient>
      </defs>
      {filled && <path className="sparkline-fill" d={area} fill={`url(#sparklineFill-${id})`} />}
      <path className="sparkline-line" d={path} />
    </svg>
  );
}
