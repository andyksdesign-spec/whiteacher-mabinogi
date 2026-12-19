import { useState } from 'react';
import { resolveAssetUrl } from '../config/site';

interface AssetThumbProps {
  src?: string;
  alt: string;
  fallbackText: string;
  accentColor?: string;
  size?: 'sm' | 'md' | 'lg';
  shape?: 'rounded' | 'circle';
  zoomable?: boolean;
}

const SIZE_CLASSES = {
  sm: 'h-9 w-9 text-xs',
  md: 'h-12 w-12 text-sm',
  lg: 'h-16 w-16 text-lg',
};

export default function AssetThumb({
  src,
  alt,
  fallbackText,
  accentColor = 'var(--brand-emerald)',
  size = 'md',
  shape = 'rounded',
  zoomable = false,
}: AssetThumbProps) {
  const [failed, setFailed] = useState(false);
  const resolved = resolveAssetUrl(src);
  const radiusClass = shape === 'circle' ? 'rounded-full' : 'rounded-xl';

  if (resolved && !failed) {
    return (
      <img
        src={resolved}
        alt={alt}
        onError={() => setFailed(true)}
        data-zoomable={zoomable ? 'true' : undefined}
        className={`${SIZE_CLASSES[size]} ${radiusClass} shrink-0 border border-[var(--border-strong)] bg-[var(--bg-subtle)] object-cover shadow-xs ${
          zoomable ? 'cursor-zoom-in transition hover:scale-105' : ''
        }`}
      />
    );
  }

  return (
    <div
      aria-hidden="true"
      className={`${SIZE_CLASSES[size]} ${radiusClass} flex shrink-0 items-center justify-center border border-[var(--border-subtle)] bg-[var(--bg-subtle)] font-display font-bold select-none`}
      style={{ color: accentColor }}
    >
      {fallbackText.slice(0, 2)}
    </div>
  );
}
