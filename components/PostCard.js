'use client';
import Link from 'next/link';
import { KIND_COLOR } from '@/lib/data';
import { useLang } from '@/components/LangProvider';
import PostMeta from '@/components/PostMeta';

export default function PostCard({ post }) {
  const { t } = useLang();
  return (
    <Link href={`/post/${post.id}`} className="card">
      <div className="card-photo">
        {post.photo_url ? (
          <img src={post.photo_url} alt={post.title} loading="lazy" />
        ) : (
          <div className="noimg" aria-hidden="true">{post.species === 'cat' ? '🐱' : '🐶'}</div>
        )}
        <span className="badge" style={{ background: KIND_COLOR[post.kind] }}>
          {t(post.kind)}
        </span>
      </div>
      <div className="card-body">
        <h3>{post.title}</h3>
        <PostMeta post={post} />
      </div>
    </Link>
  );
}
