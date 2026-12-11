'use client';
import { useEffect, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { DIVISIONS, MAX_PHOTOS, KINDS, NEEDS_LOCATION, GENDERS, SIZES, postPhotos, toYesNo, fromYesNo } from '@/lib/data';
import { useLang } from '@/components/LangProvider';

const MapView = dynamic(() => import('@/components/MapView'), { ssr: false });

const MAX_PHOTO_BYTES = 5 * 1024 * 1024;

// Create a post, or edit `post` when given. `user` must be signed in.
export default function PostForm({ user, post }) {
  const { t } = useLang();
  const router = useRouter();

  const [kind, setKind] = useState(post?.kind || 'give_away');
  const [species, setSpecies] = useState(post?.species || 'cat');
  const [title, setTitle] = useState(post?.title || '');
  const [description, setDescription] = useState(post?.description || '');
  const [age, setAge] = useState(post?.age_text || '');
  const [gender, setGender] = useState(post?.gender || '');
  const [size, setSize] = useState(post?.size || '');
  const [vaccinated, setVaccinated] = useState(toYesNo(post?.vaccinated));
  const [neutered, setNeutered] = useState(toYesNo(post?.neutered));
  const [division, setDivision] = useState(post?.division || '');
  const [district, setDistrict] = useState(post?.district || '');
  const [contact, setContact] = useState(post?.contact || '');
  const [kept, setKept] = useState(() => postPhotos(post)); // already-uploaded photo URLs
  const [files, setFiles] = useState([]); // new photos to upload on save
  const [pos, setPos] = useState(post?.latitude != null ? [post.latitude, post.longitude] : null); // [lat, lng]
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  function useMyLocation() {
    if (!navigator.geolocation) return setError('Geolocation is not supported on this device.');
    navigator.geolocation.getCurrentPosition(
      (p) => setPos([p.coords.latitude, p.coords.longitude]),
      () => setError('Could not get your location. Tap the map instead.'),
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }

  const previews = useMemo(() => files.map((f) => URL.createObjectURL(f)), [files]);
  useEffect(() => () => previews.forEach((u) => URL.revokeObjectURL(u)), [previews]);

  function addFiles(e) {
    const picked = [...(e.target.files || [])];
    e.target.value = ''; // let the same file be picked again after removing it
    setError('');
    if (picked.some((f) => f.size > MAX_PHOTO_BYTES)) setError(t('photoTooBig'));
    const ok = picked.filter((f) => f.size <= MAX_PHOTO_BYTES);
    const room = MAX_PHOTOS - kept.length - files.length;
    if (ok.length > room) setError(t('tooManyPhotos'));
    setFiles([...files, ...ok.slice(0, Math.max(0, room))]);
  }

  async function uploadPhoto(file, i) {
    const ext = (file.name.split('.').pop() || 'jpg').toLowerCase();
    const path = `${user.id}/${Date.now()}-${i}.${ext}`;
    const up = await supabase.storage.from('animal-photos').upload(path, file, { contentType: file.type });
    if (up.error) throw up.error;
    return supabase.storage.from('animal-photos').getPublicUrl(path).data.publicUrl;
  }

  async function submit(e) {
    e.preventDefault();
    setError('');
    if (NEEDS_LOCATION.includes(kind) && !pos) return setError(t('rescueNeedsLocation'));
    setBusy(true);
    try {
      const urls = [...kept, ...(await Promise.all(files.map(uploadPhoto)))];
      const fields = {
        kind,
        species,
        title,
        description: description || null,
        age_text: age || null,
        gender: gender || null,
        size: size || null,
        vaccinated: fromYesNo(vaccinated),
        neutered: fromYesNo(neutered),
        division: division || null,
        district: district || null,
        contact: contact || null,
        photo_urls: urls,
        photo_url: urls[0] || null, // cover photo for cards and link previews
        latitude: pos ? pos[0] : null,
        longitude: pos ? pos[1] : null,
      };
      const q = post
        ? supabase.from('posts').update(fields).eq('id', post.id)
        : supabase.from('posts').insert(fields);
      const { data, error } = await q.select('id').single();
      if (error) throw error;
      router.push(`/post/${data.id}`);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit}>
      <label>{t('kind')}</label>
      <select value={kind} onChange={(e) => setKind(e.target.value)}>
        {KINDS.map((k) => (
          <option key={k} value={k}>{t(k)}</option>
        ))}
      </select>

      <label>{t('species')}</label>
      <select value={species} onChange={(e) => setSpecies(e.target.value)}>
        <option value="cat">{t('cat')}</option>
        <option value="dog">{t('dog')}</option>
      </select>

      <label>{t('title')}</label>
      <input value={title} onChange={(e) => setTitle(e.target.value)} required minLength={3} maxLength={120} />

      <label>{t('description')}</label>
      <textarea value={description} onChange={(e) => setDescription(e.target.value)} maxLength={2000} />

      <label>{t('age')}</label>
      <input value={age} onChange={(e) => setAge(e.target.value)} />

      <div className="form-grid">
        <div>
          <label htmlFor="gender">{t('gender')}</label>
          <select id="gender" value={gender} onChange={(e) => setGender(e.target.value)}>
            <option value="">{t('notSure')}</option>
            {GENDERS.map((g) => <option key={g} value={g}>{t(g)}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="size">{t('size')}</label>
          <select id="size" value={size} onChange={(e) => setSize(e.target.value)}>
            <option value="">{t('notSure')}</option>
            {SIZES.map((s) => <option key={s} value={s}>{t(s)}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="vaccinated">{t('vaccinatedQ')}</label>
          <select id="vaccinated" value={vaccinated} onChange={(e) => setVaccinated(e.target.value)}>
            <option value="">{t('notSure')}</option>
            <option value="yes">{t('yes')}</option>
            <option value="no">{t('no')}</option>
          </select>
        </div>
        <div>
          <label htmlFor="neutered">{t('neuteredQ')}</label>
          <select id="neutered" value={neutered} onChange={(e) => setNeutered(e.target.value)}>
            <option value="">{t('notSure')}</option>
            <option value="yes">{t('yes')}</option>
            <option value="no">{t('no')}</option>
          </select>
        </div>
      </div>

      <label>{t('division')}</label>
      <select value={division} onChange={(e) => setDivision(e.target.value)}>
        <option value="">—</option>
        {DIVISIONS.map((d) => (
          <option key={d} value={d}>{d}</option>
        ))}
      </select>

      <label>{t('district')}</label>
      <input value={district} onChange={(e) => setDistrict(e.target.value)} />

      <label>{t('contact')}</label>
      <input value={contact} onChange={(e) => setContact(e.target.value)} />

      <label htmlFor="photos">{t('photos')}</label>
      <p className="muted small">{t('photosHint')}</p>
      {(kept.length > 0 || files.length > 0) && (
        <div className="photo-picker">
          {kept.map((u) => (
            <div key={u} className="thumb">
              <img src={u} alt="" />
              <button type="button" aria-label={t('removePhoto')} onClick={() => setKept(kept.filter((k) => k !== u))}>✕</button>
            </div>
          ))}
          {previews.map((u, i) => (
            <div key={u} className="thumb">
              <img src={u} alt="" />
              <button type="button" aria-label={t('removePhoto')} onClick={() => setFiles(files.filter((_, j) => j !== i))}>✕</button>
            </div>
          ))}
        </div>
      )}
      {kept.length + files.length < MAX_PHOTOS && (
        <input id="photos" type="file" accept="image/*" multiple onChange={addFiles} />
      )}

      <label>
        {t('pickLocation')}
        {NEEDS_LOCATION.includes(kind) ? ' *' : ''}
      </label>
      <button type="button" className="btn secondary" onClick={useMyLocation}>📍 {t('useMyLocation')}</button>
      <div className="mapbox">
        <MapView center={pos || undefined} picked={pos} onPick={setPos} />
      </div>

      {error && <p className="error">{error}</p>}
      <div className="row">
        <button className="btn" disabled={busy}>{busy ? '…' : t(post ? 'save' : 'submit')}</button>
      </div>
    </form>
  );
}
