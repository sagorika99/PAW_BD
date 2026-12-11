'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { timeAgo } from '@/lib/data';
import { useSession } from '@/lib/useSession';
import { useLang } from '@/components/LangProvider';

export default function MessagesPage() {
  const { t } = useLang();
  const { user, loading } = useSession();
  const [convos, setConvos] = useState(null);
  const [unread, setUnread] = useState(new Set());
  const [error, setError] = useState('');

  useEffect(() => {
    if (!user) return;
    // RLS returns only conversations this user is part of.
    Promise.all([
      supabase
        .from('conversations')
        .select('id, owner_id, last_message_at, post:posts(id, title, photo_url)')
        .order('last_message_at', { ascending: false }),
      supabase.from('messages').select('conversation_id').is('read_at', null).neq('sender_id', user.id),
    ]).then(([c, u]) => {
      if (c.error || u.error) return setError((c.error || u.error).message);
      setConvos(c.data);
      setUnread(new Set(u.data.map((m) => m.conversation_id)));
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
    <div className="page" style={{ maxWidth: 720 }}>
      <h1>{t('messages')}</h1>
      {error && <p className="error">{error}</p>}
      {convos?.length === 0 && <p className="muted">{t('noMessages')}</p>}
      <ul className="inbox">
        {convos?.map((c) => (
          <li key={c.id}>
            <Link href={`/messages/${c.id}`} className={unread.has(c.id) ? 'unread' : ''}>
              {c.post?.photo_url ? <img src={c.post.photo_url} alt="" /> : <span className="noimg">🐾</span>}
              <span>
                <strong>{c.post?.title || t('postGone')}</strong>
                <span className="muted small">
                  {c.owner_id === user.id ? t('interestedPerson') : t('postOwner')} · {timeAgo(c.last_message_at)}
                </span>
              </span>
              {unread.has(c.id) && <i className="dot" aria-label="unread" />}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
