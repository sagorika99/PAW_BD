'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { PUBLIC_COLS } from '@/lib/data';
import { useSession } from '@/lib/useSession';
import { useLang } from '@/components/LangProvider';
import PostCard from '@/components/PostCard';

export default function SavedPage() {
  const { t } = useLang();
  const { user, loading } = useSession();
  const [posts, setPosts] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!user) return;
    supabase
      .from('saved_posts')
      .select(`created_at, post:posts(${PUBLIC_COLS})`)
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .then(({ data, error }) => {
        if (error) setError(error.message);
        // post is null when it was deleted or has expired
        else setPosts((data || []).map((r) => r.post).filter(Boolean));
      });
  }, [user]);

  if (loading) return <div className="page" />;
  if (!user)
    return (
      <div className="page">
        <p>{t('loginToContinue')}</p>
        <Link className="btn" href="/login">{t('login')}</Link>
      </div>
    );

  return (
    <div className="page">
      <h1>{t('savedPosts')}</h1>
      {error && <p className="error">{error}</p>}
      {posts?.length === 0 && (
        <p className="muted">
          {t('noSaved')} <Link href="/board">{t('board')}</Link>
        </p>
      )}
      <div className="grid">
        {posts?.map((p) => (
          <PostCard key={p.id} post={p} />
        ))}
      </div>
    </div>
  );
}
