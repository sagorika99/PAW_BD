'use client';
import Link from 'next/link';
import { useSession } from '@/lib/useSession';
import { useLang } from '@/components/LangProvider';
import PostForm from '@/components/PostForm';

export default function NewPostPage() {
  const { t } = useLang();
  const { user, loading } = useSession();

  if (loading) return <div className="page" />;
  if (!user)
    return (
      <div className="page">
        <p>{t('needLogin')}</p>
        <Link className="btn" href="/login">{t('login')}</Link>
      </div>
    );

  return (
    <div className="page" style={{ maxWidth: 640 }}>
      <h1>{t('newPost')}</h1>
      <PostForm user={user} />
    </div>
  );
}
