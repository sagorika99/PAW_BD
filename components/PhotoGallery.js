'use client';
import { useState } from 'react';
import { useLang } from '@/components/LangProvider';

// Big photo plus clickable thumbnails when there is more than one.
export default function PhotoGallery({ urls, alt }) {
  const { t } = useLang();
  const [active, setActive] = useState(0);
  if (!urls.length) return null;
  const current = urls[Math.min(active, urls.length - 1)];

  return (
    <div className="gallery">
      <img className="gallery-main" src={current} alt={alt} />
      {urls.length > 1 && (
        <div className="gallery-thumbs">
          {urls.map((u, i) => (
            <button
              key={u}
              type="button"
              className={i === active ? 'active' : ''}
              aria-label={`${t('photo')} ${i + 1}`}
              aria-pressed={i === active}
              onClick={() => setActive(i)}
            >
              <img src={u} alt="" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
