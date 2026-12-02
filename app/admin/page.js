'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { KIND_COLOR, groupByPost, timeAgo } from '@/lib/data';
import { useSession } from '@/lib/useSession';
import { useLang } from '@/components/LangProvider';

export default function AdminPage() {
  const { t } = useLang();
  const { user, loading } = useSession();
  const [isAdmin, setIsAdmin] = useState(null);
  const [groups, setGroups] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    const { data, error } = await supabase
      .from('post_reports')
      .select('id, post_id, reason, created_at, post:posts(id, title, kind, status)')
      .order('created_at', { ascending: false });
    if (error) setError(error.message);
    else setGroups(groupByPost(data || []));
  }, []);

  useEffect(() => {
    if (!user) return;
    supabase.rpc('is_admin').then(({ data, error }) => {
      if (error) return setError(error.message);
      setIsAdmin(!!data);
      if (data) load();
    });
  }, [user, load]);

  async function run(q) {
    setError('');
    const { error } = await q;
    if (error) setError(error.message);
    else load();
  }

  const hide = (id) => run(supabase.from('posts').update({ status: 'closed' }).eq('id', id));
  const dismiss = (id) => run(supabase.from('post_reports').delete().eq('post_id', id));
  const remove = (id) => confirm(t('confirmDelete')) && run(supabase.from('posts').delete().eq('id', id));

  if (loading || (user && isAdmin === null && !error)) return <div className="page" />;
  if (!user || isAdmin === false)
    return (
      <div className="page">
        <p>{t('adminOnly')}</p>
        {!user && <Link className="btn" href="/login">{t('login')}</Link>}
      </div>
    );

  return (
    <div className="page" style={{ maxWidth: 820 }}>
      <h1>{t('reportedPosts')}</h1>
      {error && <p className="error">{error}</p>}
      {groups?.length === 0 && <p className="muted">{t('noReports')}</p>}
      {groups?.map(({ post, reports }) => (
        <section key={post.id} className="box report">
          <div className="report-head">
            <span className="badge" style={{ background: KIND_COLOR[post.kind] }}>{t(post.kind)}</span>
            <Link href={`/post/${post.id}`}><h3>{post.title}</h3></Link>
            <span className="muted small">
              {t('reportCount').replace('{n}', reports.length)} · {t(post.status)}
            </span>
          </div>
          <ul className="report-reasons">
            {reports.map((r) => (
              <li key={r.id}>
                “{r.reason}” <span className="muted small">{timeAgo(r.created_at)}</span>
              </li>
            ))}
          </ul>
          <div className="row">
            {post.status !== 'closed' && <button className="btn secondary" onClick={() => hide(post.id)}>{t('hidePost')}</button>}
            <button className="btn secondary" onClick={() => dismiss(post.id)}>{t('dismissReports')}</button>
            <button className="btn danger" onClick={() => remove(post.id)}>{t('delete')}</button>
          </div>
        </section>
      ))}
    </div>
  );
}
