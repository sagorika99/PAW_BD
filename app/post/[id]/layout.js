import { supabase } from '@/lib/supabase';

const KIND_LABEL = { give_away: 'For adoption', adopt_request: 'Wants to adopt', rescue_alert: 'Needs rescue', lost: 'Lost pet', found: 'Found pet' };

// Link previews (Open Graph) for WhatsApp / Facebook shares of a post.
export async function generateMetadata({ params }) {
  const { id } = await params;
  const { data: post } = await supabase
    .from('posts')
    .select('title,description,photo_url,kind,species,district')
    .eq('id', id)
    .maybeSingle();
  if (!post) return { title: 'PawBD' };

  const title = `${KIND_LABEL[post.kind]}: ${post.title} – PawBD`;
  const description =
    post.description?.slice(0, 160) ||
    `A ${post.species}${post.district ? ` in ${post.district}` : ''} on PawBD.`;
  const images = post.photo_url ? [post.photo_url] : undefined;

  return {
    title,
    description,
    openGraph: { title, description, images, type: 'article' },
    twitter: { card: images ? 'summary_large_image' : 'summary', title, description, images },
  };
}

export default function PostLayout({ children }) {
  return children;
}
