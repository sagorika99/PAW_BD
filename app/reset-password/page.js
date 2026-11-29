'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { useLang } from '@/components/LangProvider';

const MIN_PASSWORD = 6;

export default function ResetPasswordPage() {
  const { t } = useLang();
  const router = useRouter();
  const [status, setStatus] = useState('checking'); // checking | ready | invalid | done
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    // Supabase puts errors like otp_expired in the hash or query when the link is bad.
    const params = new URLSearchParams(window.location.hash.slice(1) + '&' + window.location.search.slice(1));
    if (params.get('error') || params.get('error_description')) {
      setStatus('invalid');
      return;
    }
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (session && (event === 'PASSWORD_RECOVERY' || event === 'SIGNED_IN')) setStatus('ready');
    });
    // getSession waits until the client has consumed the recovery token from the URL.
    supabase.auth.getSession().then(({ data }) => {
      setStatus((s) => (s === 'checking' ? (data.session ? 'ready' : 'invalid') : s));
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  async function submit(e) {
    e.preventDefault();
    setError('');
    if (password !== confirm) {
      setError(t('passwordMismatch'));
      return;
    }
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) {
      setError(error.message);
      return;
    }
    setStatus('done');
    setTimeout(() => router.push('/'), 1500);
  }

  return (
    <div className="page" style={{ maxWidth: 420 }}>
      <h2>{t('updatePassword')}</h2>
      {status === 'checking' && <p>…</p>}
      {status === 'invalid' && (
        <>
          <p className="error">{t('resetLinkInvalid')}</p>
          <Link href="/login">{t('backToSignIn')}</Link>
        </>
      )}
      {status === 'done' && <p className="ok">{t('passwordUpdated')}</p>}
      {status === 'ready' && (
        <form onSubmit={submit}>
          <label>{t('newPassword')}</label>
          <input type="password" minLength={MIN_PASSWORD} value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="new-password" />
          <label>{t('confirmPassword')}</label>
          <input type="password" minLength={MIN_PASSWORD} value={confirm} onChange={(e) => setConfirm(e.target.value)} required autoComplete="new-password" />
          <div className="row">
            <button className="btn" disabled={busy}>{t('updatePassword')}</button>
          </div>
          {error && <p className="error">{error}</p>}
        </form>
      )}
    </div>
  );
}
