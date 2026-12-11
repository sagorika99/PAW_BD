'use client';
import { timeAgo, healthKeys } from '@/lib/data';
import { useLang } from '@/components/LangProvider';

// Species/age, place, and a status chip only when the status is worth flagging.
export default function PostMeta({ post }) {
  const { t } = useLang();
  const expired = post.expires_at && new Date(post.expires_at) < new Date();
  const place = [post.district, post.division].filter(Boolean).join(', ');
  const chip = expired ? 'expired' : post.status !== 'open' ? post.status : null;

  return (
    <div className="meta">
      <p>{[t(post.species), post.age_text, post.gender && t(post.gender), post.size && t(post.size)].filter(Boolean).join(', ')}</p>
      {healthKeys(post).length > 0 && <p>{healthKeys(post).map((k) => t(k)).join(' · ')}</p>}
      {place && <p>📍 {place}</p>}
      <p className="meta-foot">
        {chip && <span className={`chip chip-${chip}`}>{t(chip)}</span>}
        <span>{timeAgo(post.created_at)}</span>
      </p>
    </div>
  );
}
