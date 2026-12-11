'use client';
import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { useParams, useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { PUBLIC_COLS, KIND_COLOR, RESCUE_DAYS, postPhotos, isActive } from '@/lib/data';
import PostMeta from '@/components/PostMeta';
import PhotoGallery from '@/components/PhotoGallery';
import SaveButton from '@/components/SaveButton';
import { useSession } from '@/lib/useSession';
import { useLang } from '@/components/LangProvider';
import ShareButtons from '@/components/ShareButtons';

const MapView = dynamic(() => import('@/components/MapView'), { ssr: false });

export default function PostPage() {
  const { id } = useParams();
  const router = useRouter();
  const { t } = useLang();
  const { user, loading: authLoading } = useSession();
  const [post, setPost] = useState(null);
  const [notFound, setNotFound] = useState(false);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    // Only signed-in users may read the `contact` column.
    const cols = user ? `${PUBLIC_COLS},contact` : PUBLIC_COLS;
    const { data, error } = await supabase.from('posts').select(cols).eq('id', id).maybeSingle();
    if (error) setError(error.message);
    else if (!data) setNotFound(true);
    else setPost(data);
  }, [id, user]);

  useEffect(() => {
    if (!authLoading) load();
  }, [authLoading, load]);

  const isOwner = user && post && post.created_by === user.id;

  async function imHelping() {
    const { error } = await supabase.rpc('mark_helping', { p_id: post.id });
    if (error) setError(error.message);
    else load();
  }

  async function setFields(fields) {
    const { error } = await supabase.from('posts').update(fields).eq('id', post.id);
    if (error) setError(error.message);
    else load();
  }

  const markClosed = () => setFields({ status: 'closed' });
  // No expiry, so a rescue alert's happy ending stays on the home page.
  const markFoundHome = () => setFields({ status: 'found_home', expires_at: null });
  const reopen = () => setFields({ status: 'open' });
  const renew = () =>
    setFields({ status: 'open', expires_at: new Date(Date.now() + RESCUE_DAYS * 86400000).toISOString() });

  async function remove() {
    if (!confirm('Delete this post?')) return;
    const { error } = await supabase.from('posts').delete().eq('id', post.id);
    if (error) setError(error.message);
    else router.push('/board');
  }

  async function message() {
    const { data, error } = await supabase.rpc('start_conversation', { p_post: post.id });
    if (error) setError(error.message);
    else router.push(`/messages/${data}`);
  }

  async function report() {
    const reason = prompt('Why are you reporting this post?');
    if (!reason) return;
    const { error } = await supabase.from('post_reports').insert({ post_id: post.id, reason });
    if (error) setError(error.code === '23505' ? 'You already reported this post.' : error.message);
    else setMsg(t('reported'));
  }

  if (notFound) return <div className="page"><p>Post not found or expired.</p></div>;
  if (!post) return <div className="page">{error && <p className="error">{error}</p>}</div>;

  const hasLoc = post.latitude != null && post.longitude != null;
  const expired = post.expires_at && new Date(post.expires_at) < new Date();

  return (
    <div className="page detail" style={{ maxWidth: 720 }}>
      <PhotoGallery urls={postPhotos(post)} alt={post.title} />
      <span className="badge" style={{ background: KIND_COLOR[post.kind] }}>{t(post.kind)}</span>
      <h1>{post.title}</h1>
      <PostMeta post={post} />

      {post.description && <p className="description">{post.description}</p>}

      <div className="box">
        {user ? (
          post.contact ? (
            <a className="contact" href={`tel:${post.contact.replace(/[^\d+]/g, '')}`}>📞 {post.contact}</a>
          ) : (
            <span className="muted">—</span>
          )
        ) : (
          <Link href="/login">{t('loginToSee')}</Link>
        )}
      </div>

      {hasLoc && (
        <div className="mapbox">
          <MapView posts={[post]} center={[post.latitude, post.longitude]} />
        </div>
      )}

      <div className="row">
        {user && post.kind === 'rescue_alert' && post.status === 'open' && (
          <button className="btn" onClick={imHelping}>🙋 {t('imHelping')}</button>
        )}
        {user && !isOwner && isActive(post) && !expired && (
          <button className="btn" onClick={message}>💬 {t('messageOwner')}</button>
        )}
        {!isOwner && <SaveButton postId={post.id} user={user} />}
        {isOwner && <Link className="btn secondary" href={`/post/${post.id}/edit`}>✎ {t('edit')}</Link>}
        {isOwner && post.kind === 'rescue_alert' && (
          <button className="btn secondary" onClick={renew}>↻ {t('renew')}</button>
        )}
        {isOwner && isActive(post) && (
          <button className="btn" onClick={markFoundHome}>🏡 {t('markFoundHome')}</button>
        )}
        {isOwner && isActive(post) && (
          <button className="btn secondary" onClick={markClosed}>✔ {t('markClosed')}</button>
        )}
        {isOwner && !isActive(post) && (
          <button className="btn secondary" onClick={reopen}>↺ {t('reopen')}</button>
        )}
        {isOwner && <button className="btn danger" onClick={remove}>{t('delete')}</button>}
        {user && !isOwner && <button className="btn secondary" onClick={report}>⚑ {t('report')}</button>}
      </div>
      {!expired && post.status !== 'closed' && <ShareButtons title={post.title} />}
      {msg && <p className="ok">{msg}</p>}
      {error && <p className="error">{error}</p>}
    </div>
  );
}
