import './globals.css';
import { Hind_Siliguri } from 'next/font/google';
import { LangProvider } from '@/components/LangProvider';
import Nav from '@/components/Nav';
import { SITE_URL } from '@/lib/data';

const title = 'PawBD – Adopt & rescue cats and dogs in Bangladesh';
const description = 'Find cats and dogs to adopt, request a pet, and report animals in danger on a map.';

export const metadata = {
  metadataBase: new URL(SITE_URL),
  title,
  description,
  openGraph: { title, description, siteName: 'PawBD', type: 'website' },
};

export const viewport = { width: 'device-width', initialScale: 1, themeColor: '#d9480f' };

// Covers Bengali and Latin, so Bangla and English text match.
const font = Hind_Siliguri({ subsets: ['bengali', 'latin'], weight: ['400', '500', '600', '700'], variable: '--font-body' });

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={font.variable}>
      <body>
        <LangProvider>
          <Nav />
          <main>{children}</main>
        </LangProvider>
      </body>
    </html>
  );
}
