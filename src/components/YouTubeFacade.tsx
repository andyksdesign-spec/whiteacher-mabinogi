import { useState } from 'react';
import { Play, ExternalLink } from 'lucide-react';

interface YouTubeFacadeProps {
  videoId: string;
  title: string;
  aspect?: 'video' | 'short';
  duration?: string;
  typeLabel?: string;
}

export default function YouTubeFacade({
  videoId,
  title,
  aspect = 'video',
  duration,
  typeLabel,
}: YouTubeFacadeProps) {
  const [playing, setPlaying] = useState(false);

  const aspectClass = aspect === 'short' ? 'aspect-[9/16]' : 'aspect-video';
  const thumbUrl = `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
  const embedUrl = `https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&rel=0`;
  const watchUrl =
    aspect === 'short'
      ? `https://www.youtube.com/shorts/${videoId}`
      : `https://www.youtube.com/watch?v=${videoId}`;

  return (
    <div className={`relative w-full ${aspectClass} overflow-hidden rounded-xl bg-black/90`}>
      {playing ? (
        <iframe
          src={embedUrl}
          title={title}
          className="h-full w-full border-0"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
        />
      ) : (
        <button
          type="button"
          onClick={() => setPlaying(true)}
          aria-label={`播放影片：${title}`}
          className="group relative flex h-full w-full cursor-pointer items-center justify-center text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-emerald)]"
        >
          <img
            src={thumbUrl}
            alt={title}
            loading="lazy"
            className="absolute inset-0 h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-black/20 transition-opacity group-hover:from-black/80" />

          {typeLabel && (
            <span className="absolute top-3 left-3 rounded-md bg-black/75 px-2.5 py-1 text-xs font-semibold text-white backdrop-blur-xs">
              {typeLabel}
            </span>
          )}

          {duration && (
            <span className="absolute right-3 bottom-3 rounded-md bg-black/80 px-2 py-0.5 font-mono text-xs font-medium text-white">
              {duration}
            </span>
          )}

          <div className="relative z-10 flex h-14 w-14 items-center justify-center rounded-full bg-[var(--brand-crimson)] text-white shadow-lg transition-transform duration-200 group-hover:scale-110">
            <Play className="ml-0.5 h-6 w-6 fill-current" />
          </div>
        </button>
      )}

      {playing && (
        <a
          href={watchUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="absolute top-2 right-2 z-20 inline-flex items-center gap-1 rounded-md bg-black/75 px-2 py-1 text-[11px] font-medium text-white hover:bg-black"
        >
          YouTube 觀看 <ExternalLink className="h-3 w-3" />
        </a>
      )}
    </div>
  );
}
