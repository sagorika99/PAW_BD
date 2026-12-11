// Columns anonymous visitors may read (the `contact` column is hidden from them).
export const PUBLIC_COLS =
  'id,kind,species,title,description,age_text,photo_url,photo_urls,latitude,longitude,division,district,status,created_by,created_at,expires_at,gender,size,vaccinated,neutered';

export const MAX_PHOTOS = 5;

export const GENDERS = ['male', 'female'];
export const SIZES = ['small', 'medium', 'large'];

// Form <select> value ('', 'yes', 'no') <-> nullable boolean column (null = not sure).
export const toYesNo = (b) => (b == null ? '' : b ? 'yes' : 'no');
export const fromYesNo = (v) => (v === '' ? null : v === 'yes');

// Translation keys for the health facts a post states, e.g. ['vaccinated', 'notNeutered'].
export function healthKeys(post) {
  const keys = [];
  if (post.vaccinated != null) keys.push(post.vaccinated ? 'vaccinated' : 'notVaccinated');
  if (post.neutered != null) keys.push(post.neutered ? 'neutered' : 'notNeutered');
  return keys;
}

// All photos of a post; older posts only have the single photo_url.
export function postPhotos(post) {
  if (post?.photo_urls?.length) return post.photo_urls;
  return post?.photo_url ? [post.photo_url] : [];
}

export const DIVISIONS = [
  'Dhaka',
  'Chattogram',
  'Sylhet',
  'Rajshahi',
  'Khulna',
  'Barishal',
  'Rangpur',
  'Mymensingh',
];

export const BD_CENTER = [23.685, 90.3563];

// Every post kind, in display order (board tabs, filters, legend, form).
export const KINDS = ['give_away', 'adopt_request', 'rescue_alert', 'lost', 'found'];
// Kinds that only make sense with a place on the map.
export const NEEDS_LOCATION = ['rescue_alert', 'lost', 'found'];

export const KIND_COLOR = {
  give_away: '#16a34a',
  adopt_request: '#2563eb',
  rescue_alert: '#dc2626',
  lost: '#9333ea',
  found: '#b45309',
};

export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://paw-bd.vercel.app';

export const RESCUE_DAYS = 14;

// Posts still looking for help; 'closed' and 'found_home' are finished.
export const ACTIVE_STATUSES = ['open', 'someone_helping'];
export const isActive = (post) => ACTIVE_STATUSES.includes(post.status);

// Great-circle distance in km between two [lat, lng] points (haversine).
export function distanceKm([lat1, lng1], [lat2, lng2]) {
  const rad = (d) => (d * Math.PI) / 180;
  const a =
    Math.sin(rad(lat2 - lat1) / 2) ** 2 +
    Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(rad(lng2 - lng1) / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(a));
}

export function timeAgo(iso) {
  const s = Math.max(1, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (s < 3600) return `${Math.floor(s / 60) || 1}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  return `${Math.floor(s / 86400)}d`;
}

// Group report rows by post: [{ post, reports: [...] }], most-reported first.
export function groupByPost(rows) {
  const byPost = new Map();
  for (const r of rows) {
    if (!r.post) continue; // post already deleted
    const g = byPost.get(r.post_id) || { post: r.post, reports: [] };
    byPost.set(r.post_id, { ...g, reports: [...g.reports, r] });
  }
  return [...byPost.values()].sort((a, b) => b.reports.length - a.reports.length);
}

// Append a chat message unless it is already there (own sends arrive twice: insert result + realtime).
export function addMessage(list, msg) {
  return list.some((m) => m.id === msg.id) ? list : [...list, msg];
}
