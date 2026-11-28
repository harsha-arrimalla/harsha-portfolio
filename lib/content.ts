/**
 * Homepage copy, lifted out of the old component so both the canvas site and
 * the classic one read from a single source. Figures here are the ones cleared
 * for public use — anything interview-only stays out of this repo entirely.
 */

export const MARQUEE = [
    'Agentic AI',
    'Design systems',
    '0 → 1 product',
    'Enterprise UX',
    'Fintech',
    'Healthcare',
    'Prototyping in code',
];

export const HERO = {
    lines: [
        [{ t: 'Product design' }],
        [{ t: 'for complex', style: 'accent' as const }],
        [{ t: 'workflows.' }],
    ],
    lead:
        'I’m Harsha, a Senior Product Designer at Mondee in Hyderabad. I design enterprise tools and AI products, working from research through release. I also build working products to test how the interactions behave.',
};

export const STATEMENT =
    'I work on the moments where people need to compare, commit, or recover when something goes wrong.';

export const ABOUT_BODY =
    '4+ years in product design across travel, enterprise software, and regulated banking. My work at Mondee includes creator onboarding, corporate travel, and tools for travel agents. I work with product managers, engineers, and operations teams; on independent projects, I design and build the implementation too.';

export interface Capability {
    num: string;
    title: string;
    description: string;
    evidence: string;
    stack: string[];
}

export const CAPABILITIES: Capability[] = [
    {
        num: '01',
        title: 'Agentic & conversational AI',
        description:
            'AI interfaces built for complete decision clarity and human control—pairing natural conversation with price benchmarks, inline policy rationale, and explicit recovery states.',
        evidence: 'Miraee — shipped to 6 corporate clients',
        stack: ['Agent UX', 'Decision clarity', 'Recovery states'],
    },
    {
        num: '02',
        title: 'Marketplaces & discovery',
        description:
            'Marketplace architecture designed around both supply creators and everyday consumers, turning unstructured brochures and moods into bookable itineraries.',
        evidence: 'Aarna — 3× monthly published listings',
        stack: ['Supply tooling', 'Discovery', 'Trust'],
    },
    {
        num: '03',
        title: 'Enterprise & fintech density',
        description:
            'Motion and hierarchy have a purpose. I design risk-proportional interfaces that guide users, protect irreversible actions, and make dense B2B or Web3 workflows effortless to scan.',
        evidence: 'Equora & Mondee — self-custody and B2B ops',
        stack: ['Design systems', 'Risk-proportional UX', 'Data density'],
    },
    {
        num: '04',
        title: 'Shipping it, not just speccing it',
        description:
            'Static design tools stop where the hard part starts. On my own products I write the production code too — web and native clients, the backend behind them, and the agent runtime that makes them work.',
        evidence: 'Hita — designed and engineered solo, MVP in ~6 days',
        stack: ['Next.js', 'React Native', 'Fastify', 'Claude API'],
    },
];

export interface Role {
    period: string;
    role: string;
    company: string;
    detail: string;
}

export const EXPERIENCE: Role[] = [
    {
        period: 'Jul 2023 — Present',
        role: 'Senior Product Designer',
        company: 'Mondee',
        detail:
            'Product design across Aarna, Miraee, and B2B booking tools. Aarna’s creator step-two abandonment fell from 62% to 37% after launch; monthly listings grew from approximately 350 to 1,100. The marketplace reached 10.4K cumulative signups in six months. Built shared tokens, components, and interaction patterns with product and engineering partners.',
    },
    {
        period: '2026 · Self-initiated',
        role: 'Designer & Builder — Hita',
        company: 'Independent',
        detail:
            'Designed and built a working travel companion across web, React Native, backend, and AI orchestration. Tested with six friends-and-family participants over two weekends; their difficulty finding location sharing changed the navigation.',
    },
    {
        period: 'Nov 2022 — Jul 2023',
        role: 'UI/UX Designer',
        company: 'Virtusa',
        detail:
            'Owned 3–4 end-to-end regulated banking workflows — requirements through wireframes, high-fidelity UI, prototypes and annotated specs for an offshore engineering team, where accuracy, hierarchy and error prevention were critical.',
    },
    {
        period: 'Feb 2022 — Nov 2022',
        role: 'UI Designer',
        company: 'GlobalLogic',
        detail:
            'Delivered 30+ UI screens and interactive prototypes for an enterprise product across 6+ Agile sprints, contributing reusable patterns back to the shared design library.',
    },
    {
        period: 'Jan 2019 — Dec 2021',
        role: 'Graphic & Motion Designer',
        company: 'Prime Pixel',
        detail:
            'Motion graphics and visual design in After Effects, Illustrator and Blender — the typography, hierarchy and visual-communication foundation behind the interface work that followed.',
    },
];

/** Frame names down the left gutter, matching the section order. */
export const FRAMES = [
    { id: 'cover', label: 'Cover' },
    { id: 'work', label: 'Selected work' },
    { id: 'about', label: 'About' },
    { id: 'build', label: 'Built end to end' },
    { id: 'experience', label: 'Experience' },
    { id: 'explorations', label: 'Explorations' },
    { id: 'open-source', label: 'Open source' },
    { id: 'contact', label: 'Contact' },
];
