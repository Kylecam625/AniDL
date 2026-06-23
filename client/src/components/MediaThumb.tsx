import { useEffect, useState } from 'react';
import { Play } from 'lucide-react';

interface MediaThumbProps {
  src?: string | null;
  alt: string;
  className?: string;
  loading?: 'eager' | 'lazy';
  priority?: boolean;
}

export function MediaThumb({ src, alt, className = '', loading = 'lazy', priority = false }: MediaThumbProps) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);
  if (!src || failed) {
    return (
      <div className={`media-thumb media-thumb-fallback ${className}`} role="img" aria-label={alt}>
        <div className="fallback-sun" />
        <div className="fallback-city" />
        <div className="fallback-figure" />
        <span className="fallback-play"><Play size={18} fill="currentColor" /></span>
      </div>
    );
  }
  return (
    <img
      className={`media-thumb ${className}`}
      src={src}
      alt={alt}
      loading={loading}
      decoding="async"
      fetchPriority={priority ? 'high' : 'auto'}
      onError={() => setFailed(true)}
    />
  );
}
