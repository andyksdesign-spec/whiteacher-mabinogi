import { useEffect, useState } from 'react';
import { X, ZoomIn } from 'lucide-react';

interface ActiveImage {
  src: string;
  alt: string;
}

/**
 * 全站攻略截圖與圖示放大燈箱（Lightbox）
 * 自動監聽頁面上所有 `[data-lightbox-scope] img` 與 `[data-zoomable="true"]` 點擊事件，
 * 讓手機與桌面玩家點一下就能全螢幕放大看裝備面板數字、走位截圖與符文圖示。
 */
export default function ImageLightbox() {
  const [active, setActive] = useState<ActiveImage | null>(null);

  useEffect(() => {
    const scopeImgs = document.querySelectorAll<HTMLImageElement>(
      '[data-lightbox-scope] img, img[data-zoomable="true"]'
    );
    scopeImgs.forEach((img) => {
      img.classList.add('cursor-zoom-in');
    });

    const onClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target || target.tagName !== 'IMG') return;
      const img = target as HTMLImageElement;
      const inScope =
        img.dataset.zoomable === 'true' || Boolean(img.closest('[data-lightbox-scope]'));
      if (!inScope) return;
      // 忽略外部 YouTube 縮圖按鈕（讓它維持播放行為）
      if (img.closest('button')) return;

      e.preventDefault();
      setActive({
        src: img.currentSrc || img.src,
        alt: img.alt || '圖片預覽',
      });
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActive(null);
    };

    document.addEventListener('click', onClick);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('click', onClick);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  if (!active) return null;

  return (
    <div
      id="image-lightbox-overlay"
      role="dialog"
      aria-modal="true"
      aria-label={active.alt}
      onClick={() => setActive(null)}
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/85 p-4 backdrop-blur-xs sm:p-8"
    >
      <button
        id="image-lightbox-close"
        type="button"
        onClick={() => setActive(null)}
        aria-label="關閉圖片預覽"
        className="fixed top-4 right-4 z-50 inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-white/15 text-white backdrop-blur-xs transition hover:bg-white/25"
      >
        <X className="h-5 w-5" />
      </button>

      <div
        className="relative flex max-h-[85vh] max-w-5xl flex-col items-center"
        onClick={(e) => e.stopPropagation()}
      >
        <img
          src={active.src}
          alt={active.alt}
          className="max-h-[78vh] w-auto max-w-full rounded-xl border border-white/15 object-contain shadow-2xl"
        />
        <div className="mt-3 flex items-center gap-2 rounded-full bg-black/65 px-4 py-1.5 text-xs text-white/90">
          <ZoomIn className="h-3.5 w-3.5 text-[var(--brand-gold)]" />
          <span>{active.alt}</span>
          <span className="text-white/50">· 點擊空白處或按 ESC 關閉</span>
        </div>
      </div>
    </div>
  );
}
