'use client';

import React, { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import Footer from './Footer';
import ProjectLogo from './ProjectLogo';
import { containDialogFocus } from '@/lib/dialog';
import { getAdjacentCaseStudies, type CaseStudyData } from '@/lib/caseStudiesData';

function Plate({ label, children, id, sunk = false }: {
  label: string; children: React.ReactNode; id: string; sunk?: boolean;
}) {
  return (
    <section id={id} className={`hx-band${sunk ? ' hx-band-sunk' : ''}`} aria-label={label}>
      <div className="hx-shell">{children}</div>
    </section>
  );
}

export default function CaseStudy({ data }: { data: CaseStudyData }) {
  const [step, setStep] = useState(0);
  const [zoom, setZoom] = useState<{ src: string; label: string } | null>(null);
  const [fullSize, setFullSize] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const detailsRef = useRef<HTMLDetailsElement>(null);
  const { prev, next } = getAdjacentCaseStudies(data.slug);
  const current = data.flowSteps[step] ?? data.flowSteps[0];

  useEffect(() => {
    if (!zoom || !dialogRef.current) return;
    const dialog = dialogRef.current;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    dialog.showModal();
    return () => {
      dialog.close();
      document.body.style.overflow = previousOverflow;
      opener?.focus({ preventScroll: true });
    };
  }, [zoom]);

  // Links into optional material still work on initial load and back/forward.
  useEffect(() => {
    const revealHash = () => {
      const id = window.location.hash.slice(1);
      const target = id ? document.getElementById(id) : null;
      if (target && detailsRef.current?.contains(target)) {
        detailsRef.current.open = true;
        target.scrollIntoView({ block: 'start' });
      }
    };
    revealHash();
    window.addEventListener('hashchange', revealHash);
    return () => window.removeEventListener('hashchange', revealHash);
  }, []);

  function openImage(src: string, label: string) {
    setFullSize(false);
    setZoom({ src, label });
  }

  function screen(src: string, label: string, priority = false) {
    return (
      <button type="button" className="hx-frame hx-frame-wide" onClick={() => openImage(src, label)} aria-label={`Enlarge ${label}`}>
        <Image src={src} alt={label} fill priority={priority} sizes="(max-width: 1080px) 90vw, 46vw" />
        <span className="hx-image-action">Inspect image</span>
      </button>
    );
  }

  return (
    <main id="main" tabIndex={-1} className="hx-case" style={{ ['--accent' as string]: data.accent }}>
      <section id="overview" className="hx-shell hx-case-hero">
        <div className="hx-case-topbar">
          <Link href="/#work" className="hx-link">← Selected work</Link>
          <span className="hx-mono">{data.year}</span>
        </div>
        <div className="hx-case-head">
          <div>
            <div className="hx-case-brand"><ProjectLogo slug={data.slug} title={data.title} /></div>
            <h1 className="hx-display hx-case-h1">{data.title}</h1>
          </div>
          <div>
            <p className="hx-case-thesis">{data.thesis}</p>
            <p className="hx-case-tagline">{data.tagline}</p>
            {data.downloadPdf && <a className="hx-btn" href={data.downloadPdf.href} target="_blank" rel="noreferrer">{data.downloadPdf.label}</a>}
          </div>
        </div>
        <dl className="hx-facts">
          {Object.entries(data.facts).map(([label, value]) => (
            <div className="hx-fact" key={label}><dt>{label}</dt><dd>{value}</dd></div>
          ))}
        </dl>
        <nav className="hx-case-nav" aria-label="In this case study">
          <a href="#overview">Overview</a><a href="#decisions">Decisions</a><a href="#outcomes">Outcomes</a>
          <a href="#details" onClick={() => { if (detailsRef.current) detailsRef.current.open = true; }}>Research & screens</a>
        </nav>
        {data.overview ? (
          <div className="hx-overview">
            <div><h2>The problem</h2><p>{data.overview.problem}</p></div>
            <div><h2>My contribution & team</h2><p>{data.overview.contribution}</p></div>
            <div><h2>Evidence</h2><p>{data.overview.evidence}</p></div>
            <p className="hx-note">{data.overview.limits}</p>
          </div>
        ) : (
          <div className="hx-overview"><p className="hx-lead">{data.summary}</p>{data.confidentialityNote && <p className="hx-note">{data.confidentialityNote}</p>}</div>
        )}
        <div className="hx-kpis">
          {data.headlineMetrics.map((metric) => (
            <div key={metric.label} className="hx-kpi">
              <span className="hx-kpi-value">{metric.value}</span><span className="hx-kpi-label">{metric.label}</span><p className="hx-kpi-detail">{metric.detail}</p>
            </div>
          ))}
        </div>
      </section>

      <Plate id="decisions" label="Design decisions">
        <h2 className="hx-display hx-h2">The decisions that shaped the product.</h2>
        <div className="hx-decisions">
          {data.decisions.map((decision) => (
            <article key={decision.number} className="hx-decision">
              <div>
                <h3 className="hx-h3">{decision.title}</h3>
                <dl className="hx-decision-grid">
                  <div className="hx-decision-line"><dt>Evidence</dt><dd>{decision.evidence}</dd></div>
                  <div className="hx-decision-line"><dt>Decision</dt><dd>{decision.decision}</dd></div>
                  <div className="hx-decision-line"><dt>Trade-off</dt><dd>{decision.tradeoff}</dd></div>
                  <div className="hx-decision-line is-impact"><dt>Result</dt><dd>{decision.impact}</dd></div>
                </dl>
              </div>
              <div className="hx-decision-visual">
                {decision.image && screen(decision.image, decision.alt)}
                {decision.workflow && <ol className="hx-workflow">{decision.workflow.map((item) => <li key={item}>{item}</li>)}</ol>}
                {decision.evidenceNote && <p className="hx-note">{decision.evidenceNote}</p>}
              </div>
            </article>
          ))}
        </div>
      </Plate>

      <Plate id="outcomes" label="Outcomes" sunk>
        <h2 className="hx-display hx-h2">{data.outcomes.headline}</h2>
        <p className="hx-body">{data.outcomes.caption}</p>
        <div className="hx-outcomes">
          {data.outcomes.cards.map((card) => (
            <div className="hx-outcome" key={card.title}><span className="hx-outcome-metric">{card.metric}</span><h3 className="hx-h3">{card.title}</h3><p>{card.detail}</p></div>
          ))}
        </div>
        <div id="reflection" className="hx-reflection">
          <h3 className="hx-h3">What I would carry forward</h3>
          <p className="hx-quote">{data.reflection.quote}</p>
          <p className="hx-body">{data.reflection.takeaway}</p>
        </div>
      </Plate>

      <details id="details" className="hx-study-details" ref={detailsRef}>
        <summary className="hx-shell">Explore the research, workflow, and screens <span>Optional detail</span></summary>
        <Plate id="context" label="Project context">
          <h2 className="hx-display hx-h2">{data.context.headline}</h2>
          <p className="hx-body">{data.context.narrative}</p>
          <div className="hx-compare">
            {[data.context.beforeState, data.context.reframedState].map((state) => (
              <div className="hx-compare-col" key={state.title}><h3 className="hx-h3">{state.title}</h3><ul>{state.points.map((point) => <li key={point}>{point}</li>)}</ul></div>
            ))}
          </div>
          <div className="hx-success">
            {Object.entries(data.context.successModel).map(([key, value]) => <div key={key}><span className="hx-mono">{key === 'userOutcome' ? 'User outcome' : key}</span><p>{value}</p></div>)}
          </div>
        </Plate>
        <Plate id="discovery" label="Discovery" sunk>
          <h2 className="hx-display hx-h2">{data.discovery.headline}</h2><p className="hx-body">{data.discovery.intro}</p>
          <div className="hx-discovery">{data.discovery.metrics.map((metric) => <div className="hx-discovery-cell" key={metric.label}><span className="hx-discovery-num">{metric.number}</span><span className="hx-mono">{metric.label}</span><p className="hx-kpi-detail">{metric.detail}</p></div>)}</div>
          <div className="hx-insight"><h3 className="hx-h3">What changed the direction</h3><p>{data.discovery.keyInsight}</p></div>
        </Plate>
        <Plate id="architecture" label="Workflow architecture">
          <h2 className="hx-display hx-h2">{data.architecture.headline}</h2><p className="hx-body">{data.architecture.description}</p>
          <div className="hx-arch">
            <div className="hx-arch-node"><strong>{data.architecture.entryNode.title}</strong><p>{data.architecture.entryNode.subtitle}</p></div>
            <div className="hx-arch-lanes">{data.architecture.lanes.map((lane) => <div className="hx-arch-lane" key={lane.lane}><h3 className="hx-h3">{lane.lane}</h3><p>{lane.subtitle}</p><div className="hx-arch-items">{lane.nodes.map((node) => <div className="hx-arch-item" key={node.title}><strong>{node.title}</strong><span>{node.detail}</span></div>)}</div></div>)}</div>
            <div className="hx-arch-node"><strong>{data.architecture.outputNode.title}</strong><p>{data.architecture.outputNode.subtitle}</p></div>
            <div className="hx-arch-flow">{data.architecture.systemFlow.map((item) => <span key={item}>{item}</span>)}</div>
          </div>
        </Plate>
        <Plate id="walkthrough" label="Screen walkthrough" sunk>
          <h2 className="hx-display hx-h2">{data.slug === 'aarna' ? 'The traveler experience.' : 'Explore the screens.'}</h2>
          {data.slug === 'aarna' && <p className="hx-body">These screens show discovery and trip planning. They do not illustrate the creator intake used to measure the listing and abandonment outcomes.</p>}
          <div className="hx-walk">
            <div className="hx-walk-controls">
              <label htmlFor="screen-selector" className="hx-mono">Choose a screen</label>
              <select id="screen-selector" value={step} onChange={(event) => setStep(Number(event.target.value))}>
                {data.flowSteps.map((item, index) => <option key={item.step} value={index}>{item.step} — {item.title}</option>)}
              </select>
              <div className="hx-walk-buttons">
                <button type="button" className="hx-btn" disabled={step === 0} onClick={() => setStep((value) => value - 1)}>Previous</button>
                <span className="hx-mono">{step + 1} / {data.flowSteps.length}</span>
                <button type="button" className="hx-btn" disabled={step === data.flowSteps.length - 1} onClick={() => setStep((value) => value + 1)}>Next</button>
              </div>
              <div className="hx-walk-copy" aria-live="polite" aria-atomic="true"><h3 className="hx-h3">{current.title}</h3><p>{current.caption}</p><p className="hx-annotation">{current.annotation}</p></div>
            </div>
            <div className="hx-walk-stage">{screen(current.image, current.title)}</div>
          </div>
        </Plate>
        {data.explorations && <Plate id="explorations" label="Explorations">
          <h2 className="hx-display hx-h2">{data.explorations.headline}</h2><p className="hx-body">{data.explorations.subtitle}</p>
          <div className="hx-explorations">{data.explorations.items.map((item) => <article className="hx-exploration" key={item.version}><div className="hx-exploration-top"><span className="hx-mono">{item.version}</span><span className="hx-status" data-status={item.status}>{item.status}</span></div>{screen(item.image, item.label)}<h3 className="hx-h3">{item.label}</h3><p>{item.summary}</p><p className="hx-exploration-why">{item.whyItMatters}</p></article>)}</div>
        </Plate>}
        <Plate id="validation" label="Validation" sunk>
          <h2 className="hx-display hx-h2">{data.validation.headline}</h2>
          <div className="hx-validation">{data.validation.steps.map((item) => <div className="hx-validation-step" key={item.number}><h3 className="hx-h3">{item.title}</h3><p>{item.detail}</p></div>)}</div>
        </Plate>
      </details>

      <nav className="hx-pager" aria-label="Case study navigation">
        <Link href={`/projects/${prev.slug}`}><span className="hx-mono">← Previous case study</span><span className="hx-pager-title">{prev.title}</span></Link>
        <Link href={`/projects/${next.slug}`}><span className="hx-mono">Next case study →</span><span className="hx-pager-title">{next.title}</span></Link>
      </nav>
      <Footer />

      <dialog ref={dialogRef} className="hx-lightbox" aria-label={zoom?.label ?? 'Image viewer'} onKeyDown={containDialogFocus} onCancel={() => setZoom(null)} onClose={() => setZoom(null)} data-lenis-prevent>
        {zoom && <>
          <div className="hx-lightbox-bar">
            <span className="hx-mono">{zoom.label}</span>
            <div className="hx-lightbox-actions">
              <button type="button" className="hx-btn" aria-pressed={fullSize} onClick={() => setFullSize((value) => !value)}>{fullSize ? 'Fit image' : 'Actual size'}</button>
              <a href={zoom.src} className="hx-btn" target="_blank" rel="noreferrer">Open original ↗</a>
              <button type="button" className="hx-btn" autoFocus onClick={() => setZoom(null)}>Close</button>
            </div>
          </div>
          <div className={`hx-lightbox-stage${fullSize ? ' is-original' : ''}`} tabIndex={0} aria-label="Image; scroll to inspect at actual size">
            {/* Original pixels are intentional here: the viewer must expose readable, natural-size artwork. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={zoom.src} alt={zoom.label} />
          </div>
        </>}
      </dialog>
    </main>
  );
}
