import { sparklinePath } from '../format';

interface SparklineProps {
  values: number[];
  className?: string;
  width?: number;
  height?: number;
  filled?: boolean;
}

export function Sparkline({ values, className = '', width = 180, height = 34, filled = false }: SparklineProps) {
  const path = sparklinePath(values, width, height);
  const area = `${path} L${width} ${height} L0 ${height} Z`;
  return (
    <svg className={`sparkline ${className}`} viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" aria-hidden="true">
      {filled && <path className="sparkline-fill" d={area} />}
      <path className="sparkline-line" d={path} />
    </svg>
  );
}
