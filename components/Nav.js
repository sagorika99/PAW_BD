'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { useSession } from '@/lib/useSession';
import { useLang } from '@/components/LangProvider';

export default function Nav() {
  const { user } = useSession();
  const { lang, setLang, t } = useLang();
  const [isAdmin, setIsAdmin] = useState(false);
  const [hasUnread, setHasUnread] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    if (!user) return setIsAdmin(false);
    supabase.rpc('is_admin').then(({ data }) => setIsAdmin(!!data)); // failure just hides the link
  }, [user]);

  // shortcut: rechecks unread messages on page change and after a chat is read, not live; subscribe via Realtime if users ask
  useEffect(() => {
    if (!user) return setHasUnread(false);
    const check = () =>
      supabase
        .from('messages')
        .select('id', { count: 'exact', head: true })
        .is('read_at', null)
        .neq('sender_id', user.id)
        .then(({ count }) => setHasUnread(count > 0)); // failure just hides the dot
    check();
    window.addEventListener('messages-read', check);
    return () => window.removeEventListener('messages-read', check);
  }, [user, pathname]);

  return (
    <header className="nav">
      <Link href="/" className="brand">
        <span className="brand-mark" aria-hidden="true">🐾</span>
        {t('appName')}
      </Link>
      <nav>
        <Link href="/">{t('map')}</Link>
        <Link href="/board">{t('board')}</Link>
        <Link href="/new" className="cta">
          + {t('post')}
        </Link>
        {user && <Link href="/mine">{t('myPosts')}</Link>}
        {user && (
          <Link href="/messages">
            {t('messages')}
            {hasUnread && <i className="nav-dot" aria-label="unread" />}
          </Link>
        )}
        {user && <Link href="/saved">♥ {t('savedPosts')}</Link>}
        {isAdmin && <Link href="/admin">{t('admin')}</Link>}
        {user ? (
          <button className="link" onClick={() => supabase.auth.signOut()}>
            {t('logout')}
          </button>
        ) : (
          <Link href="/login">{t('login')}</Link>
        )}
        <button className="link" onClick={() => setLang(lang === 'en' ? 'bn' : 'en')}>
          {lang === 'en' ? 'বাংলা' : 'EN'}
        </button>
      </nav>
    </header>
  );
}
