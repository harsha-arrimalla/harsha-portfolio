import React from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { CASE_STUDIES } from '@/lib/caseStudiesData';
import { BUILD } from '@/lib/build';
import { ABOUT_BODY, EXPERIENCE, HERO, STATEMENT } from '@/lib/content';
import type { RepoCard } from '@/lib/openSource';
import { SITE } from '@/lib/site';

function Frame({ id, index, label, note, children }: {
    id: string;
    index: string;
    label: string;
    note?: string;
    children: React.ReactNode;
}) {
    return (
        <section id={id} className="cv-frame" aria-labelledby={`${id}-heading`}>
            <div className="cv-frame-head">
                <h2 id={`${id}-heading`} className="cv-frame-name" data-sw="chip" data-sw-label={label}>
                    <i aria-hidden="true" />{index} — {label}
                </h2>
                {note && <span className="cv-frame-note" data-sw="text">{note}</span>}
            </div>
            <div className="cv-frame-body">{children}</div>
        </section>
    );
}

export default function SwarmHome({ repos }: { repos: RepoCard[] }) {
    const featured = ['aarna', 'miraee', 'mondee'].flatMap((slug) =>
        CASE_STUDIES.filter((study) => study.slug === slug));
    const explorations = CASE_STUDIES.filter((study) =>
        ['equora', 'pranik', 'qualifyze'].includes(study.slug));

    return (
        <main id="main" tabIndex={-1} className="cv">
            <section id="cover" className="cv-cover">
                <div className="cv-cover-head">
                    <span className="cv-frame-name" data-sw="chip"><i aria-hidden="true" />Harsha Arrimalla · Product designer</span>
                    <span className="cv-frame-note" data-sw="text">{SITE.location} · 4+ years in product design</span>
                </div>
                <div className="cv-cover-grid">
                    <h1 className="cv-display">
                        {HERO.lines.map((line, i) => (
                            <span className="cv-display-line" key={i} data-sw="text">
                                {line.map((part, j) => (
                                    <span key={j} className={'style' in part ? `cv-${part.style}` : undefined}>
                                        {part.t}{j < line.length - 1 ? ' ' : ''}
                                    </span>
                                ))}
                            </span>
                        ))}
                    </h1>
                    <div className="cv-cover-copy">
                        <p className="cv-lead" data-sw="text">{HERO.lead}</p>
                        <p className="cv-availability" data-sw="chip">Open to senior product design roles</p>
                        <div className="cv-actions">
                            <Link href="#work" className="cv-btn cv-btn-fill" data-sw="rect">View work</Link>
                            <a href={SITE.resume} className="cv-btn" data-sw="rect">View résumé</a>
                            <a href={`mailto:${SITE.email}`} className="cv-btn" data-sw="rect">Get in touch</a>
                        </div>
                    </div>
                </div>
            </section>

            <Frame id="work" index="01" label="Selected work" note="Three shipped products · Mondee">
                <div className="cv-work">
                    {featured.map((cs, i) => (
                        <article className="cv-case" key={cs.slug} data-sw="rect" data-sw-label={cs.title} style={{ ['--accent' as string]: cs.accent }}>
                            <Link href={`/projects/${cs.slug}`} className="cv-case-plate" aria-label={`View ${cs.title} case study`}>
                                <Image src={cs.card?.image ?? cs.heroImage} alt={cs.card?.imageCaption ?? `${cs.title} product interface`}
                                    fill sizes={i === 0 ? '(max-width: 900px) 90vw, 46vw' : '(max-width: 900px) 90vw, 42vw'}
                                    priority={i === 0} data-sw="image" data-sw-label={cs.title} />
                            </Link>
                            <div className="cv-case-copy">
                                <div className="cv-case-head">
                                    <h3 className="cv-case-title" data-sw="text"><Link href={`/projects/${cs.slug}`}>{cs.title}</Link></h3>
                                    <span className="cv-case-year">{cs.year}</span>
                                </div>
                                <p className="cv-case-context">Shipped · {cs.facts.role}</p>
                                <p className="cv-case-summary" data-sw="text">{cs.card?.title ?? cs.tagline}</p>
                                <p className="cv-case-result" data-sw="text">{cs.card?.outcome}</p>
                                <p className="cv-body cv-case-caption">{cs.card?.imageCaption}</p>
                                <Link href={`/projects/${cs.slug}`} className="cv-case-cta">Read {cs.title} case study →</Link>
                            </div>
                        </article>
                    ))}
                </div>
            </Frame>

            <Frame id="about" index="02" label="How I work" note="Research, decisions, and delivery">
                <div className="cv-about">
                    <p className="cv-statement" data-sw="text">{STATEMENT}</p>
                    <div className="cv-about-side">
                        <p className="cv-body" data-sw="text">{ABOUT_BODY}</p>
                        <ul className="cv-working-notes">
                            <li><strong>Start with the friction.</strong> Support calls, workflow observation, and funnel data help locate the problem.</li>
                            <li><strong>Make the trade-off explicit.</strong> Each featured case study explains what the chosen approach gave up.</li>
                            <li><strong>Check the implementation.</strong> I review production builds and use working prototypes when static screens cannot answer the question.</li>
                        </ul>
                        <a href={SITE.links.linkedin} target="_blank" rel="noreferrer" className="cv-btn">LinkedIn ↗</a>
                    </div>
                </div>
            </Frame>

            <Frame id="build" index="03" label="Designed & built" note="Hita · Independent working product">
                <div className="cv-build">
                    <Link href="/projects/hita" className="cv-build-preview" aria-label="View Hita case study">
                        <Image src="/images/projects/hita-home.png" alt="Hita travel homepage with destination search, fares, restaurants, and safety categories" fill sizes="(max-width: 1080px) 90vw, 44vw" data-sw="image" data-sw-label="Hita" />
                    </Link>
                    <div className="cv-build-copy">
                        <h3 className="cv-h2" data-sw="text">Testing the idea by building it.</h3>
                        <p className="cv-body">Hita is a travel companion I designed and implemented across web, mobile, and a multi-agent backend. A working MVP let me test latency, itinerary changes, and the boundary between the conversation and agent activity.</p>
                        <p className="cv-body">Six friends-and-family testers tried it over two weekends. Difficulty finding location sharing led me to move SOS and Family Share into the persistent header. This is early product testing, not evidence of broad adoption.</p>
                        <div className="cv-tags">{BUILD.stack.map((item) => <span className="cv-tag" key={item}>{item}</span>)}</div>
                        <div className="cv-actions">
                            <Link href="/projects/hita" className="cv-btn">Read the case study</Link>
                            <a href={BUILD.live} target="_blank" rel="noreferrer" className="cv-btn">Try Hita ↗</a>
                            <a href={BUILD.repo} target="_blank" rel="noreferrer" className="cv-btn">Source ↗</a>
                        </div>
                    </div>
                </div>
            </Frame>

            <Frame id="experience" index="04" label="Experience" note="Product design since 2022 · Visual design since 2019">
                <div className="cv-exp">
                    {EXPERIENCE.filter((role) => role.company !== 'Independent').map((role) => (
                        <div className="cv-exp-row" key={role.company} data-sw="rect" data-sw-label={role.company}>
                            <span className="cv-exp-period">{role.period}</span>
                            <div className="cv-exp-who"><h3>{role.role}</h3><span>{role.company}</span></div>
                            <p>{role.detail}</p>
                        </div>
                    ))}
                </div>
            </Frame>

            <Frame id="explorations" index="05" label="Independent explorations" note="Concepts and research studies · Not production outcomes">
                <div className="cv-explorations">
                    {explorations.map((cs) => (
                        <article key={cs.slug} className="cv-exploration" data-sw="rect" data-sw-label={cs.title}>
                            <h3><Link href={`/projects/${cs.slug}`}>{cs.title} →</Link></h3>
                            <p className="cv-body">{cs.slug === 'equora' ? 'A self-custody wallet concept exploring clearer recovery and transfer decisions.' : cs.slug === 'pranik' ? 'A care companion concept exploring patient-to-clinician continuity in English, Hindi, and Telugu.' : 'An independent study of supplier qualification, audit findings, and corrective actions.'}</p>
                            <span className="cv-frame-note">{cs.slug === 'qualifyze' ? 'Independent UX study' : 'Design concept'}</span>
                        </article>
                    ))}
                </div>
            </Frame>

            <section id="open-source" className="cv-source-section">
                <details>
                    <summary>More code & independent builds</summary>
                    <div className="cv-repos">
                        {repos.map((repo) => (
                            <a className="cv-repo" key={repo.name} href={repo.url} target="_blank" rel="noreferrer">
                                <span className="cv-repo-name">{repo.name}</span>
                                <p className="cv-repo-blurb">{repo.blurb}</p>
                                <span className="cv-repo-foot">{repo.language && <i>{repo.language}</i>}<i>{repo.role}</i></span>
                            </a>
                        ))}
                    </div>
                </details>
            </section>

            <footer id="contact" className="cv-frame cv-contact">
                <div className="cv-frame-head"><span className="cv-frame-name">06 — Contact</span><span className="cv-frame-note">{SITE.availability}</span></div>
                <h2 className="cv-display cv-display-sm" data-sw="text">Let’s talk about your team.</h2>
                <div className="cv-actions">
                    <a className="cv-btn cv-btn-fill" href={`mailto:${SITE.email}`}>Email Harsha</a>
                    <a className="cv-btn" href={SITE.resume}>View résumé</a>
                    <a className="cv-btn" href={SITE.links.linkedin} target="_blank" rel="noreferrer">LinkedIn ↗</a>
                </div>
                <p className="cv-contact-email"><a href={`mailto:${SITE.email}`}>{SITE.email}</a></p>
                <div className="cv-rule" />
                <div className="cv-colophon">
                    <span>© {new Date().getFullYear()} {SITE.name}</span>
                    <span>Built in Next.js. <a href="/">Replay the build animation</a>, inspired by <a href="https://califa.github.io/swarm-site/" target="_blank" rel="noreferrer">Swarm</a> and <a href="https://github.com/DhvanilPatel/swarm-cursors" target="_blank" rel="noreferrer">Swarm Rebuild</a>.</span>
                </div>
            </footer>
        </main>
    );
}
