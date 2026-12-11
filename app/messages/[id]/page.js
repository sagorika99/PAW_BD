'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { addMessage, timeAgo } from '@/lib/data';
import { useSession } from '@/lib/useSession';
import { useLang } from '@/components/LangProvider';

// shortcut: loads the last 200 messages only, add "load older" if chats get that long
const PAGE = 200;

export default function ChatPage() {
  const { id } = useParams();
  const { t } = useLang();
  const { user, loading } = useSession();
  const [convo, setConvo] = useState(null);
  const [notFound, setNotFound] = useState(false);
  const [messages, setMessages] = useState([]);
  const [body, setBody] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const endRef = useRef(null);

  useEffect(() => {
    if (!user) return;
    let active = true;
    // Tell the Nav to recheck its unread dot once the read marks are saved.
    const markRead = () =>
      supabase.rpc('mark_read', { p_conversation: id }).then(() => window.dispatchEvent(new Event('messages-read')));

    (async () => {
      const [c, m] = await Promise.all([
        supabase.from('conversations').select('id, owner_id, post:posts(id, title)').eq('id', id).maybeSingle(),
        supabase
          .from('messages')
          .select('id, sender_id, body, created_at')
          .eq('conversation_id', id)
          .order('created_at', { ascending: false })
          .limit(PAGE),
      ]);
      if (!active) return;
      if (c.error || m.error) return setError((c.error || m.error).message);
      if (!c.data) return setNotFound(true);
      setConvo(c.data);
      setMessages(m.data.reverse());
      markRead();
    })();

    const channel = supabase
      .channel(`chat:${id}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'messages', filter: `conversation_id=eq.${id}` },
        ({ new: msg }) => {
          setMessages((list) => addMessage(list, msg));
          if (msg.sender_id !== user.id) markRead();
        }
      )
      .subscribe();

    return () => {
      active = false;
      supabase.removeChannel(channel);
    };
  }, [id, user]);

  // Braces matter: newer Chrome's scrollIntoView returns a Promise, which React rejects as an effect cleanup.
  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' });
  }, [messages]);

  async function send(e) {
    e.preventDefault();
    const text = body.trim();
    if (!text || sending) return; // Enter can fire while a send is in flight
    setSending(true);
    setError('');
    const { data, error } = await supabase
      .from('messages')
      .insert({ conversation_id: id, body: text })
      .select('id, sender_id, body, created_at')
      .single();
    setSending(false);
    if (error) return setError(error.message);
    setBody('');
    setMessages((list) => addMessage(list, data));
  }

  if (loading) return <div className="page" />;
  if (!user)
    return (
      <div className="page">
        <p>{t('loginToContinue')}</p>
        <Link className="btn" href="/login">{t('login')}</Link>
      </div>
    );
  if (notFound) return <div className="page"><p>{t('chatNotFound')}</p></div>;
  if (!convo) return <div className="page">{error && <p className="error">{error}</p>}</div>;

  const otherLabel = convo.owner_id === user.id ? t('interestedPerson') : t('postOwner');

  return (
    <div className="page" style={{ maxWidth: 720 }}>
      <Link href="/messages" className="muted small">{t('backToMessages')}</Link>
      <h1>
        {convo.post ? <Link href={`/post/${convo.post.id}`}>{convo.post.title}</Link> : t('postGone')}
      </h1>
      <p className="muted small">{otherLabel}</p>

      <ol className="chat" aria-live="polite">
        {messages.map((m) => {
          const mine = m.sender_id === user.id;
          return (
            <li key={m.id} className={mine ? 'mine' : ''}>
              <span className="sr-only">{mine ? t('you') : otherLabel}: </span>
              {m.body}
              <time className="small">{timeAgo(m.created_at)}</time>
            </li>
          );
        })}
        <li ref={endRef} className="chat-end" aria-hidden="true" />
      </ol>

      <form className="chat-form" onSubmit={send}>
        <label htmlFor="chat-body" className="sr-only">{t('typeMessage')}</label>
        <textarea
          id="chat-body"
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder={t('typeMessage')}
          maxLength={2000}
          rows={2}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) send(e);
          }}
        />
        <button className="btn" disabled={sending || !body.trim()}>{t('send')}</button>
      </form>
      {error && <p className="error">{error}</p>}
    </div>
  );
}
