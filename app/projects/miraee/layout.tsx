import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Miraee — Enterprise AI Travel Case Study | Harsha Arrimalla',
  description: 'Corporate travel design: fare comparison, policy explanations, trip approval, and booking recovery. Live with six enterprise clients after general availability.',
  alternates: { canonical: 'https://harsha-portfolio-henna.vercel.app/projects/miraee' },
  openGraph: {
    title: 'Miraee — Making corporate booking decisions clearer',
    description: 'Policy, approval, and recovery design with production rollout and pilot evidence kept distinct. A case study by Harsha Arrimalla.',
    url: 'https://harsha-portfolio-henna.vercel.app/projects/miraee',
    type: 'article',
  },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
