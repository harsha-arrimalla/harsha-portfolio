import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Aarna — AI Travel Marketplace Case Study | Harsha Arrimalla',
  description: 'Creator listing design at Aarna: approximately 350 to 1,100 monthly listings and step-two abandonment from 62% to 37% after launch. Decisions, evidence, and limitations.',
  alternates: { canonical: 'https://harsha-portfolio-henna.vercel.app/projects/aarna' },
  openGraph: {
    title: 'Aarna — Helping travel creators publish listings',
    description: 'OCR-assisted drafting, direct form editing, and the evidence behind the design decisions. A case study by Harsha Arrimalla.',
    url: 'https://harsha-portfolio-henna.vercel.app/projects/aarna',
    type: 'article',
  },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
