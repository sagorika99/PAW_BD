'use client';
import { useEffect, useState } from 'react';
import { useLang } from '@/components/LangProvider';

export default function ShareButtons({ title }) {
  const { t } = useLang();
  const [url, setUrl] = useState('');
  const [canNative, setCanNative] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setUrl(window.location.href);
    setCanNative(typeof navigator.share === 'function');
  }, []);

  if (!url) return null;
  const text = `${title} – PawBD`;

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      prompt(t('copyLink'), url);
    }
  }

  return (
    <div className="row">
      {canNative && (
        <button className="btn secondary" onClick={() => navigator.share({ title: text, url }).catch(() => {})}>
          📤 {t('share')}
        </button>
      )}
      <a className="btn secondary" target="_blank" rel="noopener noreferrer"
        href={`https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`}>
        WhatsApp
      </a>
      <a className="btn secondary" target="_blank" rel="noopener noreferrer"
        href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`}>
        Facebook
      </a>
      <button className="btn secondary" onClick={copy}>🔗 {copied ? t('copied') : t('copyLink')}</button>
    </div>
  );
}
