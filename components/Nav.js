'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { useSession } from '@/lib/useSession';
import { useLang } from '@/components/LangProvider';

export default function Nav() {
  const { user } = useSession();
  const { lang, setLang, t } = useLang();
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    if (!user) return setIsAdmin(false);
    supabase.rpc('is_admin').then(({ data }) => setIsAdmin(!!data)); // failure just hides the link
  }, [user]);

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
