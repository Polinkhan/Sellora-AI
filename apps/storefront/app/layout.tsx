import { Baloo_Da_2, Inter, Newsreader, Noto_Sans_Bengali, Noto_Serif_Bengali } from 'next/font/google';
import type { ReactNode } from 'react';
import './globals.css';

// One pair per font choice in @sellora/shared. Browsers download only the files a page uses,
// so nothing but the default is preloaded.
const inter = Inter({ subsets: ['latin'], axes: ['opsz'], variable: '--font-latin' });
const sansBengali = Noto_Sans_Bengali({ subsets: ['bengali'], variable: '--font-bangla', preload: false });
const newsreader = Newsreader({ subsets: ['latin'], variable: '--font-newsreader', preload: false });
const serifBengali = Noto_Serif_Bengali({ subsets: ['bengali'], variable: '--font-serif-bengali', preload: false });
const baloo = Baloo_Da_2({ subsets: ['bengali', 'latin'], variable: '--font-baloo', preload: false });

const fonts = [inter, sansBengali, newsreader, serifBengali, baloo].map((f) => f.variable).join(' ');

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={fonts}>
      <body className="antialiased">{children}</body>
    </html>
  );
}
