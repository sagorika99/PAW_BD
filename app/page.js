'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { supabase } from '@/lib/supabase';
import { PUBLIC_COLS, KIND_COLOR, DIVISIONS, ACTIVE_STATUSES, distanceKm } from '@/lib/data';
import { useLang } from '@/components/LangProvider';
import PostCard from '@/components/PostCard';

const MapView = dynamic(() => import('@/components/MapView'), { ssr: false });

const NEARBY_COUNT = 5;
const NEAR_ZOOM = 12;
const HAPPY_COUNT = 8;

export default function HomePage() {
  const { t } = useLang();
  const [posts, setPosts] = useState([]);
  const [happy, setHappy] = useState([]);
  const [species, setSpecies] = useState('');
  const [kind, setKind] = useState('');
  const [division, setDivision] = useState('');
  const [me, setMe] = useState(null); // [lat, lng] after "Near me"
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    supabase
      .from('posts')
      .select(PUBLIC_COLS)
      .not('latitude', 'is', null)
      .in('status', ACTIVE_STATUSES)
      .order('created_at', { ascending: false })
      .limit(500)
      .then(({ data, error }) => {
        if (error) setError(error.message);
        else setPosts(data || []);
      });
    supabase
      .from('posts')
      .select(PUBLIC_COLS)
      .eq('status', 'found_home')
      .order('created_at', { ascending: false })
      .limit(HAPPY_COUNT)
      .then(({ data }) => setHappy(data || [])); // failure just hides the section
  }, []);

  function nearMe() {
    setError('');
    if (!navigator.geolocation) return setError(t('locationFailed'));
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (p) => {
        setMe([p.coords.latitude, p.coords.longitude]);
        setLocating(false);
      },
      () => {
        setError(t('locationFailed'));
        setLocating(false);
      },
      { enableHighAccuracy: false, timeout: 10000 }
    );
  }

  const shown = posts.filter(
    (p) => (!species || p.species === species) && (!kind || p.kind === kind) && (!division || p.division === division)
  );
  const nearby = me
    ? shown
        .map((p) => ({ ...p, km: distanceKm(me, [p.latitude, p.longitude]) }))
        .sort((a, b) => a.km - b.km)
        .slice(0, NEARBY_COUNT)
    : [];
  const labels = { give_away: t('give_away'), adopt_request: t('adopt_request'), rescue_alert: t('rescue_alert'), cat: t('cat'), dog: t('dog') };

  return (
    <div className="page">
      <h1 className="lede">{t('mapTitle')}</h1>
      <div className="filters">
        <select value={kind} onChange={(e) => setKind(e.target.value)}>
          <option value="">{t('all')}</option>
          <option value="rescue_alert">{t('rescue_alert')}</option>
          <option value="give_away">{t('give_away')}</option>
          <option value="adopt_request">{t('adopt_request')}</option>
        </select>
        <select value={species} onChange={(e) => setSpecies(e.target.value)}>
          <option value="">{t('cat')} / {t('dog')}</option>
          <option value="cat">{t('cat')}</option>
          <option value="dog">{t('dog')}</option>
        </select>
        <select value={division} onChange={(e) => setDivision(e.target.value)}>
          <option value="">{t('division')}: {t('all')}</option>
          {DIVISIONS.map((d) => (
            <option key={d} value={d}>{d}</option>
          ))}
        </select>
        <button className="btn" onClick={nearMe} disabled={locating}>
          📍 {locating ? '…' : t('nearMe')}
        </button>
      </div>
      <div className="legend">
        {['rescue_alert', 'give_away', 'adopt_request'].map((k) => (
          <span key={k}>
            <i style={{ background: KIND_COLOR[k] }} />
            {t(k)}
          </span>
        ))}
      </div>
      {error && <p className="error">{error}</p>}
      {me && (
        <div className="box" style={{ marginBottom: 12 }}>
          <h3>{t('nearby')}</h3>
          {nearby.length === 0 && <p className="muted">{t('noPosts')}</p>}
          <ul className="nearby">
            {nearby.map((p) => (
              <li key={p.id}>
                <i style={{ background: KIND_COLOR[p.kind] }} aria-hidden="true" />
                <Link href={`/post/${p.id}`}>{p.title}</Link>
                <span className="km">{p.km < 1 ? '<1' : p.km.toFixed(1)} km</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="mapwrap">
        <MapView posts={shown} labels={labels} center={me || undefined} zoom={me ? NEAR_ZOOM : undefined} picked={me} />
      </div>
      {happy.length > 0 && (
        <section className="happy">
          <h2>🏡 {t('happyEndings')}</h2>
          <p className="muted">{t('happyEndingsLede')}</p>
          <div className="grid">
            {happy.map((p) => (
              <PostCard key={p.id} post={p} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
