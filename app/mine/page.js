'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { PUBLIC_COLS } from '@/lib/data';
import { useSession } from '@/lib/useSession';
import { useLang } from '@/components/LangProvider';
import PostCard from '@/components/PostCard';

export default function MyPostsPage() {
  const { t } = useLang();
  const { user, loading } = useSession();
  const [posts, setPosts] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!user) return;
    // Includes closed and expired posts (policy posts_read_own).
    supabase
      .from('posts')
      .select(PUBLIC_COLS)
      .eq('created_by', user.id)
      .order('created_at', { ascending: false })
      .then(({ data, error }) => {
        if (error) setError(error.message);
        else setPosts(data || []);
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
      <h1>{t('myPosts')}</h1>
      {error && <p className="error">{error}</p>}
      {posts?.length === 0 && <p className="muted">{t('noPosts')}</p>}
      <div className="grid">
        {posts?.map((p) => (
          <PostCard key={p.id} post={p} />
        ))}
      </div>
    </div>
  );
}
