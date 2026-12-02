'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { useLang } from '@/components/LangProvider';

// Heart toggle backed by saved_posts. Logged-out visitors get a link to log in.
export default function SaveButton({ postId, user }) {
  const { t } = useLang();
  const [saved, setSaved] = useState(false);
  const [ready, setReady] = useState(false); // disabled until we know whether it's already saved
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!user) return;
    setReady(false);
    supabase
      .from('saved_posts')
      .select('post_id')
      .eq('post_id', postId)
      .eq('user_id', user.id)
      .maybeSingle()
      .then(({ data, error }) => {
        if (error) setError(error.message);
        else setSaved(!!data);
        setReady(true);
      });
  }, [postId, user]);

  if (!user)
    return (
      <Link className="btn secondary" href="/login">♡ {t('save')}</Link>
    );

  async function toggle() {
    setBusy(true);
    setError('');
    const { error } = saved
      ? await supabase.from('saved_posts').delete().eq('post_id', postId).eq('user_id', user.id)
      : await supabase.from('saved_posts').insert({ post_id: postId });
    setBusy(false);
    if (error?.code === '23505') setSaved(true); // already saved (e.g. from another tab)
    else if (error) setError(error.message);
    else setSaved(!saved);
  }

  return (
    <>
      <button className={`btn secondary ${saved ? 'saved' : ''}`} onClick={toggle} disabled={busy || !ready} aria-pressed={saved}>
        {saved ? `♥ ${t('saved')}` : `♡ ${t('save')}`}
      </button>
      {error && <p className="error">{error}</p>}
    </>
  );
}
