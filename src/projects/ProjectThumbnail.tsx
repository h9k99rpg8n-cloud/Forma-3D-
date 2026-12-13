import {useState} from 'react';
import {TemplateKind} from '../types/forma';

interface ProjectThumbnailProps {
  template: TemplateKind;
  thumbnailDataUrl?: string;
  alt?: string;
  className?: string;
}

export function ProjectThumbnail({
  template,
  thumbnailDataUrl,
  alt = '',
  className = '',
}: ProjectThumbnailProps) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const showImage = Boolean(thumbnailDataUrl && failedUrl !== thumbnailDataUrl);

  return (
    <div
      className={`rounded-xl bg-[#0F131D] border border-white/10 flex items-center justify-center overflow-hidden shrink-0 ${className}`}
      aria-hidden={showImage ? undefined : true}
    >
      {showImage ? (
        <img
          src={thumbnailDataUrl}
          alt={alt}
          loading="lazy"
          decoding="async"
          onError={() => setFailedUrl(thumbnailDataUrl ?? null)}
          className="w-full h-full object-cover"
        />
      ) : (
        <>
          {template === 'empty' && (
        <svg viewBox="0 0 80 80" className="w-full h-full">
          <defs>
            <pattern id="gridEmpty" width="16" height="16" patternUnits="userSpaceOnUse">
              <path
                d="M 16 0 L 0 0 0 16"
                fill="none"
                stroke="rgba(148,163,184,0.16)"
                strokeWidth="1"
              />
            </pattern>
          </defs>
          <rect width="80" height="80" fill="url(#gridEmpty)" />
          <line x1="22" y1="54" x2="58" y2="54" stroke="#3B82F6" strokeWidth="1.8" strokeOpacity="0.8" />
          <line x1="40" y1="22" x2="40" y2="54" stroke="#60A5FA" strokeWidth="1.5" strokeDasharray="3 3" />
          <circle cx="40" cy="54" r="3" fill="#60A5FA" />
        </svg>
      )}

      {template === 'character' && (
        <svg viewBox="0 0 80 80" className="w-full h-full">
          <rect width="80" height="80" fill="#0F131D" />
          <ellipse cx="40" cy="64" rx="18" ry="4.5" fill="rgba(56,189,248,0.18)" stroke="#38BDF8" strokeOpacity="0.45" strokeWidth="1" />
          <circle cx="40" cy="22" r="7" fill="#38BDF8" fillOpacity="0.85" />
          <rect x="33" y="31" width="14" height="16" rx="3" fill="#2563EB" />
          <rect x="24" y="32" width="6" height="14" rx="2.5" fill="#60A5FA" />
          <rect x="50" y="32" width="6" height="14" rx="2.5" fill="#60A5FA" />
          <rect x="33.5" y="49" width="5.5" height="13" rx="2" fill="#1D4ED8" />
          <rect x="41" y="49" width="5.5" height="13" rx="2" fill="#1D4ED8" />
        </svg>
      )}

      {template === 'scene' && (
        <svg viewBox="0 0 80 80" className="w-full h-full">
          <rect width="80" height="80" fill="#0F131D" />
          <ellipse cx="40" cy="64" rx="26" ry="5.5" fill="#1E293B" stroke="#475569" strokeWidth="1" />
          <rect x="20" y="34" width="10" height="27" fill="#64748B" />
          <polygon points="18,34 25,21 32,34" fill="#B91C1C" />
          <rect x="50" y="34" width="10" height="27" fill="#64748B" />
          <polygon points="48,34 55,21 62,34" fill="#B91C1C" />
          <rect x="30" y="42" width="20" height="19" fill="#94A3B8" />
          <rect x="36" y="49" width="8" height="12" rx="3" fill="#78350F" />
          <rect x="34" y="27" width="12" height="15" fill="#CBD5E1" />
          <polygon points="32,27 40,14 48,27" fill="#991B1B" />
        </svg>
      )}
        </>
      )}
    </div>
  );
}
