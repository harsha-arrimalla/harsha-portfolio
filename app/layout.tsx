import type { Metadata } from 'next';
import './globals.css';
import './case-study.css';
import './canvas.css';
import './swarm.css';
import Header from '@/components/Header';
import Smooth from '@/components/Smooth';
import Cursor from '@/components/Cursor';
import SwarmStage from '@/components/swarm/SwarmStage';
import { Analytics } from '@vercel/analytics/next';
import { SITE } from '@/lib/site';

export const metadata: Metadata = {
  title: `${SITE.name} — ${SITE.role}`,
  description:
    'Senior Product Designer at Mondee. Shipped work in creator onboarding, enterprise AI travel, and B2B booking tools, with independent products built in code.',
  openGraph: {
    title: `${SITE.name} — ${SITE.role}`,
    description:
      'Product design for complex workflows and AI products. Explore shipped work at Mondee, design decisions, outcomes, and independent builds.',
    type: 'website',
  },
};

// Applies the stored theme before first paint so the page never flashes.
const THEME_SCRIPT = `(function(){try{var t=localStorage.getItem('hx-theme');if(t==='dark'||t==='light'){document.documentElement.setAttribute('data-theme',t)}}catch(e){}})()`;

// Automatically build the homepage on desktop; keep the original reduced-motion
// and touch fallbacks. Running before paint avoids a flash of finished content.
const SWARM_SCRIPT = `(function(){try{
if(location.pathname!=='/')return;
if(!window.matchMedia)return;
if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
if(!matchMedia('(pointer: fine)').matches)return;
if(innerWidth<=900)return;
document.documentElement.classList.add('sw-armed');
}catch(e){}})()`;

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        {/* Root App Router layout shares this stylesheet across every route. */}
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link
          href="https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@62..125,400..800&family=IBM+Plex+Mono:wght@400;500&family=Instrument+Sans:wght@400;500;600&display=swap"
          rel="stylesheet"
        />
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
        <script dangerouslySetInnerHTML={{ __html: SWARM_SCRIPT }} />
      </head>
      <body>
        <a className="hx-skip" href="#main">
          Skip to content
        </a>
        <Smooth />
        <Cursor />
        <SwarmStage />
        <Header />
        {children}
        <Analytics />
      </body>
    </html>
  );
}
