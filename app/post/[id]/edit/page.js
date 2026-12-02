'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { PUBLIC_COLS } from '@/lib/data';
import { useSession } from '@/lib/useSession';
import { useLang } from '@/components/LangProvider';
import PostForm from '@/components/PostForm';

export default function EditPostPage() {
  const { id } = useParams();
  const { t } = useLang();
  const { user, loading } = useSession();
  const [post, setPost] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!user) return;
    supabase
      .from('posts')
      .select(`${PUBLIC_COLS},contact`)
      .eq('id', id)
      .maybeSingle()
      .then(({ data, error }) => {
        if (error) setError(error.message);
        else if (!data || data.created_by !== user.id) setError('notOwner');
        else setPost(data);
      });
  }, [id, user]);

  if (loading) return <div className="page" />;
  if (!user)
    return (
      <div className="page">
        <p>{t('loginToContinue')}</p>
        <Link className="btn" href="/login">{t('login')}</Link>
      </div>
    );

  return (
    <div className="page" style={{ maxWidth: 640 }}>
      {error && <p className="error">{error === 'notOwner' ? t('notOwner') : error}</p>}
      {post && <h1>{t('editPost')}</h1>}
      {post && <PostForm user={user} post={post} />}
    </div>
  );
}
