'use client';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { PUBLIC_COLS, DIVISIONS, ACTIVE_STATUSES, KINDS, GENDERS, SIZES } from '@/lib/data';
import { useLang } from '@/components/LangProvider';
import PostCard from '@/components/PostCard';

export default function BoardPage() {
  const { t } = useLang();
  const [kind, setKind] = useState('give_away');
  const [species, setSpecies] = useState('');
  const [division, setDivision] = useState('');
  const [district, setDistrict] = useState('');
  const [gender, setGender] = useState('');
  const [size, setSize] = useState('');
  const [vaccinatedOnly, setVaccinatedOnly] = useState(false);
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setLoading(true);
    let q = supabase
      .from('posts')
      .select(PUBLIC_COLS)
      .eq('kind', kind)
      .in('status', ACTIVE_STATUSES)
      .order('created_at', { ascending: false })
      .limit(100);
    if (species) q = q.eq('species', species);
    if (division) q = q.eq('division', division);
    if (district.trim()) q = q.ilike('district', `%${district.trim()}%`);
    if (gender) q = q.eq('gender', gender);
    if (size) q = q.eq('size', size);
    if (vaccinatedOnly) q = q.eq('vaccinated', true);
    let stale = false; // ignore responses that arrive after a newer filter change
    q.then(({ data, error }) => {
      if (stale) return;
      if (error) setError(error.message);
      else setPosts(data || []);
      setLoading(false);
    });
    return () => {
      stale = true;
    };
  }, [kind, species, division, district, gender, size, vaccinatedOnly]);

  return (
    <div className="page">
      <div className="tabs">
        {KINDS.map((k) => (
          <button key={k} className={`tab ${kind === k ? 'active' : ''}`} onClick={() => setKind(k)}>
            {t(k)}
          </button>
        ))}
      </div>
      <div className="filters">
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
        <input
          type="search"
          value={district}
          onChange={(e) => setDistrict(e.target.value)}
          placeholder={t('searchDistrict')}
          aria-label={t('searchDistrict')}
          style={{ width: 'auto', flex: 1, minWidth: 160 }}
        />
        <select value={gender} onChange={(e) => setGender(e.target.value)} aria-label={t('gender')}>
          <option value="">{t('gender')}: {t('all')}</option>
          {GENDERS.map((g) => <option key={g} value={g}>{t(g)}</option>)}
        </select>
        <select value={size} onChange={(e) => setSize(e.target.value)} aria-label={t('size')}>
          <option value="">{t('size')}: {t('all')}</option>
          {SIZES.map((s) => <option key={s} value={s}>{t(s)}</option>)}
        </select>
        <label className="check">
          <input type="checkbox" checked={vaccinatedOnly} onChange={(e) => setVaccinatedOnly(e.target.checked)} />
          {t('vaccinatedOnly')}
        </label>
      </div>
      {error && <p className="error">{error}</p>}
      {!loading && posts.length === 0 && <p className="muted">{t('noPosts')}</p>}
      <div className="grid">
        {posts.map((p) => (
          <PostCard key={p.id} post={p} />
        ))}
      </div>
    </div>
  );
}
