/**
 * Swarm — the build engine.
 *
 * The page is real, server-rendered HTML. It is hidden on first paint (see the
 * `sw-armed` class), measured after text preparation, and drawn by a crowd of
 * cursors: boxes dragged out with a crosshair, text typed with an I-beam, rules
 * pulled with the pen, repeated cards ⌥-dragged off a master.
 *
 * Nothing is reconstructed from a snapshot — every task ends by revealing the
 * element that was always there. That keeps the markup semantic, the content
 * crawlable, and the layout correct at the first frame, which is the part that
 * matters when the page is a portfolio someone is trying to read.
 *
 * Work unlocks against the scroll position, so the swarm never runs ahead of
 * the reader and never makes them wait: anything that falls behind the viewport
 * is completed instantly rather than queued.
 */

import {
    AGENT_COLORS,
    AGENT_NAMES,
    MEASURE_RED,
    SELECT_BLUE,
    cursorSprite,
    HOTSPOT,
} from './art';
import type { Agent, Guide, ItemKind, Overlay, SwarmItem, SwarmPhase, SwarmStats } from './types';

export const DEFAULT_SWARM_SPEED = 2.5;

const MIN_AGENTS = 6;
const MAX_AGENTS = 34;
/** Agents that never walk off while there is still a page to build. */
const RESIDENTS = 2;
/** The crew gathers to this size for the finale before it disperses. */
const FLOCK_AGENTS = 22;
/** How long the flock orbits the reader's pointer before walking off. */
const FLOCK_SECONDS = 7;
/** How far below the fold work is allowed to start. */
const PREROLL = 0;
/** Past this distance above the viewport, unbuilt work is simply switched on. */
const CATCHUP = 160;

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

type Routine = Generator<void, void, number>;

export interface StageRefs {
    root: HTMLElement;
    vector: SVGSVGElement;
    cursors: HTMLElement;
    badges: HTMLElement;
}

export interface EngineOptions {
    onStats?: (s: SwarmStats) => void;
    onFinish?: () => void;
}

/* ------------------------------------------------------------------ text */

/**
 * Wraps each word of a text item in its own span so typing can reveal the real
 * glyphs progressively. Element structure (links, <em>, inline code) survives:
 * only text nodes are touched. Short strings are split per character, which is
 * what makes a headline feel typed rather than pasted.
 */
function prepareText(el: HTMLElement): HTMLElement[] {
    if (el.dataset.swPrepared) {
        return Array.from(el.querySelectorAll<HTMLElement>('.sw-u'));
    }
    const perChar = (el.textContent || '').trim().length <= 48;
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    const texts: Text[] = [];
    let n = walker.nextNode();
    while (n) {
        if (n.nodeValue && n.nodeValue.trim()) texts.push(n as Text);
        n = walker.nextNode();
    }

    for (const node of texts) {
        const parts = perChar
            ? Array.from(node.nodeValue || '')
            : (node.nodeValue || '').split(/(\s+)/);
        const frag = document.createDocumentFragment();
        for (const part of parts) {
            if (!part) continue;
            if (!part.trim()) {
                frag.appendChild(document.createTextNode(part));
                continue;
            }
            const span = document.createElement('span');
            span.className = 'sw-u';
            span.textContent = part;
            frag.appendChild(span);
        }
        node.parentNode?.replaceChild(frag, node);
    }

    el.dataset.swPrepared = '1';
    return Array.from(el.querySelectorAll<HTMLElement>('.sw-u'));
}

/** Read geometry only after all text preparation has finished changing the DOM. */
function measureItem(item: SwarmItem) {
    const r = item.el.getBoundingClientRect();
    item.x = r.left + window.scrollX;
    item.y = r.top + window.scrollY;
    item.w = r.width;
    item.h = r.height;
    item.gate = item.y;
    item.spanRects = item.spans.map((span) => {
        const fragments = span.getClientRects();
        const rect = fragments[fragments.length - 1] ?? span.getBoundingClientRect();
        return { x: rect.left + window.scrollX, y: rect.top + window.scrollY, w: rect.width, h: rect.height };
    });
}

/* ------------------------------------------------------------------ scan */

export function scan(root: HTMLElement): { items: SwarmItem[]; guides: Guide[] } {
    const nodes = Array.from(root.querySelectorAll<HTMLElement>('[data-sw]'));
    const items: SwarmItem[] = [];
    const byEl = new Map<HTMLElement, SwarmItem>();
    const sy = window.scrollY;

    const textSpans = new Map<HTMLElement, HTMLElement[]>();
    for (const el of nodes) {
        if (el.dataset.sw === 'text') textSpans.set(el, prepareText(el));
    }

    nodes.forEach((el, order) => {
        const r = el.getBoundingClientRect();
        if (r.width <= 0 || r.height <= 0) return;

        const kind = (el.dataset.sw || 'rect') as ItemKind;
        let parent: SwarmItem | null = null;
        for (let p = el.parentElement; p && p !== root; p = p.parentElement) {
            const hit = byEl.get(p);
            if (hit) {
                parent = hit;
                break;
            }
        }

        const item: SwarmItem = {
            id: order,
            el,
            kind,
            x: r.left + window.scrollX,
            y: r.top + sy,
            w: r.width,
            h: r.height,
            parent,
            group: el.dataset.swGroup || null,
            master: null,
            order,
            label: el.dataset.swLabel || kind,
            state: 'wait',
            doneAt: 0,
            spans: textSpans.get(el) ?? [],
            spanRects: [],
            gate: 0,
        };
        measureItem(item);
        items.push(item);
        byEl.set(el, item);
    });

    // Repeated siblings: the first of a group is drawn properly, the rest are
    // ⌥-dragged copies of it, which is both faster and how it really works.
    const seen = new Map<string, SwarmItem>();
    for (const it of items) {
        if (!it.group) continue;
        const master = seen.get(it.group);
        if (!master) seen.set(it.group, it);
        else it.master = master;
    }

    // Guides: left edges shared by three or more items become a ruler guide
    // that the text visibly snaps onto.
    const columns = new Map<number, SwarmItem[]>();
    for (const it of items) {
        if (it.kind === 'line') continue;
        const key = Math.round(it.x);
        const bucket = columns.get(key) || [];
        bucket.push(it);
        columns.set(key, bucket);
    }
    const guides: Guide[] = [];
    let gid = 0;
    for (const [at, deps] of columns) {
        if (deps.length < 3 || guides.length >= 4) continue;
        guides.push({ id: gid++, axis: 'x', at, deps, shown: false, shownAt: 0, opacity: 0, flash: 0 });
    }

    return { items, guides };
}

/* ---------------------------------------------------------------- engine */

export class SwarmEngine {
    private stage: StageRefs;
    private opts: EngineOptions;
    private items: SwarmItem[] = [];
    private guides: Guide[] = [];
    private agents: Agent[] = [];
    private nextId = 0;
    private frontier = 0;
    private time = 0;
    private raf = 0;
    private last = 0;
    private tempo = 1;
    private scrollVel = 0;
    private lastScroll = 0;
    private spawnCooldown = 0;
    private done = 0;
    private phase: SwarmPhase = 'building';
    private startedAt = 0;
    private endedAt = 0;
    private flockSince = 0;
    private retired = 0;
    private pointer: { x: number; y: number } | null = null;
    private vectorCache = '';
    private badgeCache = '';
    private sprites = new Map<number, HTMLElement>();
    private resizeObserver: ResizeObserver | null = null;
    private root: HTMLElement | null = null;
    private geometryDirty = false;
    private layoutRevision = 0;
    private emittedAt = -Infinity;
    private emittedPhase: SwarmPhase | null = null;

    speed = DEFAULT_SWARM_SPEED;

    constructor(stage: StageRefs, opts: EngineOptions = {}) {
        this.stage = stage;
        this.opts = opts;
    }

    /* -------------------------------------------------------- lifecycle */

    mount(root: HTMLElement) {
        this.root = root;
        const { items, guides } = scan(root);
        this.items = items;
        this.guides = guides;
        this.lastScroll = window.scrollY;
        this.frontier = window.scrollY + window.innerHeight;
        this.resizeObserver = new ResizeObserver(this.remeasure);
        this.resizeObserver.observe(root);
        for (const item of items) this.resizeObserver.observe(item.el);
        window.addEventListener('resize', this.remeasure);
        document.fonts.addEventListener('loadingdone', this.remeasure);

        // Only a couple of agents are permanent. The rest arrive for the work
        // in front of them and walk off when it runs out — a crowd standing
        // around with nothing to draw is what makes the effect look fake.
        for (let i = 0; i < MIN_AGENTS; i++) {
            const left = i % 2 === 0;
            this.agents.push(
                this.makeAgent(
                    window.scrollX + (left ? -60 - rand(0, 220) : window.innerWidth + 60 + rand(0, 220)),
                    window.scrollY + rand(0.1, 0.9) * window.innerHeight,
                    i < RESIDENTS,
                ),
            );
        }

        window.addEventListener('pointermove', this.onPointer, { passive: true });
        root.addEventListener('focusin', this.onFocus);
        this.onFocus();
        this.startedAt = 0;
        this.last = performance.now();
        this.raf = requestAnimationFrame(this.frame);
        this.emit();
    }

    destroy() {
        cancelAnimationFrame(this.raf);
        window.removeEventListener('pointermove', this.onPointer);
        window.removeEventListener('resize', this.remeasure);
        document.fonts.removeEventListener('loadingdone', this.remeasure);
        this.resizeObserver?.disconnect();
        this.root?.removeEventListener('focusin', this.onFocus);
        this.phase = 'gone';
        for (const el of this.sprites.values()) el.remove();
        this.sprites.clear();
        this.stage.vector.replaceChildren();
        this.stage.badges.replaceChildren();
    }

    /**
     * Re-measure everything still pending. A resize moves every box, and a
     * cursor drawing to a stale rectangle is the one artefact that reads as a
     * bug rather than a flourish.
     */
    remeasure = () => {
        this.geometryDirty = true;
    };

    private measure() {
        let changed = false;
        for (const it of this.items) {
            const { x, y, w, h, spanRects } = it;
            measureItem(it);
            changed ||= x !== it.x || y !== it.y || w !== it.w || h !== it.h || spanRects.some((rect, index) => {
                const next = it.spanRects[index];
                return !next || rect.x !== next.x || rect.y !== next.y || rect.w !== next.w || rect.h !== next.h;
            });
        }
        for (const g of this.guides) {
            const first = g.deps[0];
            if (first) g.at = first.x;
        }
        if (changed) {
            this.layoutRevision++;
            // A live gesture will repaint on this tick. A paused selection must
            // not leave its old outline floating over the reflowed page.
            for (const agent of this.agents) agent.overlay = null;
        }
        this.geometryDirty = false;
    }

    /** Switch everything on at once — the skip button, and the reduced-motion path. */
    revealAll() {
        for (const it of this.items) {
            if (it.state !== 'done') this.complete(it, true);
        }
        this.finish();
        // Skipping means the reader wants the page, not the show: send the
        // crew off immediately rather than making them orbit first.
        this.disperse();
    }

    /**
     * The build is done. The crew gathers round the reader's pointer and
     * stays there — this is the payoff, and the reference holds it until the
     * viewer dismisses it. Nothing is hidden and nothing fades yet.
     */
    private finish() {
        if (this.phase !== 'building') return;
        this.phase = 'flocking';
        this.endedAt = this.time;
        this.flockSince = this.time;
        document.documentElement.classList.add('sw-revealed');
        for (const a of this.agents) {
            a.flocking = true;
            a.leaving = false;
            a.gen = null;
            a.item = null;
            a.overlay = null;
            a.shape = 'arrow';
        }
        this.opts.onFinish?.();
        this.emit();
    }

    /** Walk every cursor off the nearest edge. The only way they ever exit. */
    disperse() {
        if (this.phase === 'leaving' || this.phase === 'gone') return;
        this.phase = 'leaving';
        for (const a of this.agents) {
            a.flocking = false;
            a.leaving = true;
            a.item = null;
            a.overlay = null;
            a.shape = 'arrow';
            a.gen = this.leave(a);
        }
        this.emit();
    }

    private onPointer = (e: PointerEvent) => {
        this.pointer = { x: e.clientX, y: e.clientY };
    };

    private onFocus = () => {
        const target = document.activeElement;
        if (!target) return;
        // Keyboard/mouse interaction takes ownership of the focused surface.
        // Reveal it once and retire its tasks instead of typing over visible text.
        const surface = this.items.find((item) => item.el.contains(target));
        if (!surface) return;
        for (const item of this.items) {
            if (surface.el.contains(item.el)) this.settle(item);
        }
    };

    private emit() {
        // HUD text does not need a React render on every animation frame.
        if (this.phase === this.emittedPhase && this.time - this.emittedAt < 0.1) return;
        this.emittedAt = this.time;
        this.emittedPhase = this.phase;
        this.opts.onStats?.({
            done: this.done,
            total: this.items.length,
            agents: this.agents.filter((a) => !a.leaving).length,
            phase: this.phase,
            workers: this.retired + this.agents.filter((a) => a.worked).length,
            seconds: (this.endedAt || this.time) - this.startedAt,
        });
    }

    /* ------------------------------------------------------------ agents */

    private makeAgent(x: number, y: number, resident = false): Agent {
        const id = this.nextId++;
        const quick = Math.random() < 0.3;
        return {
            id,
            name: AGENT_NAMES[id % AGENT_NAMES.length],
            color: AGENT_COLORS[id % AGENT_COLORS.length],
            x,
            y,
            vx: 0,
            vy: 0,
            shape: 'arrow',
            press: 0,
            tilt: 0,
            item: null,
            gen: null,
            overlay: null,
            idleFor: 0,
            leaving: false,
            worked: false,
            pace: quick ? rand(1.15, 1.45) : rand(0.78, 1.08),
            orbit: rand(90, 200),
            curl: rand(-1, 1),
            flocking: false,
            resident,
        };
    }

    /* ------------------------------------------------------------- tasks */

    private available(): SwarmItem[] {
        const out: SwarmItem[] = [];
        const limit = Math.min(this.frontier, window.scrollY + window.innerHeight) + PREROLL;
        for (const it of this.items) {
            if (it.state !== 'wait') continue;
            if (it.gate > limit) continue;
            if (it.parent && it.parent.state !== 'done') continue;
            if (it.master && it.master.state !== 'done') continue;
            out.push(it);
        }
        return out;
    }

    private backlog(): number {
        let n = 0;
        const limit = this.frontier + PREROLL;
        for (const it of this.items) if (it.state !== 'done' && it.gate <= limit) n++;
        return n;
    }

    /** Pick the task that reads as the natural next thing for this agent. */
    private claim(a: Agent, pool: SwarmItem[]): SwarmItem | null {
        let best: SwarmItem | null = null;
        let bestScore = Infinity;
        const top = window.scrollY;
        const bottom = top + window.innerHeight;
        for (const it of pool) {
            const onScreen = it.y >= top - 80 && it.y <= bottom;
            const dist = Math.hypot(it.x - a.x, it.y - a.y);
            const score = (onScreen ? 0 : 1e6) + it.y * 0.25 + dist * 0.5;
            if (score < bestScore) {
                bestScore = score;
                best = it;
            }
        }
        return best;
    }

    private complete(it: SwarmItem, instant = false) {
        if (it.state === 'done') return;
        it.state = 'done';
        it.doneAt = this.time;
        it.el.classList.add('sw-on');
        if (instant) it.el.classList.add('sw-instant');
        it.el.style.removeProperty('--sw-p');
        it.el.style.removeProperty('clip-path');
        it.el.style.removeProperty('transform');
        for (const s of it.spans) s.classList.add('on');
        this.done++;
    }

    private settle(it: SwarmItem) {
        this.complete(it, true);
        const worker = this.agents.find((agent) => agent.item === it);
        if (!worker) return;
        worker.item = null;
        worker.gen = null;
        worker.overlay = null;
        worker.shape = 'arrow';
    }

    /* -------------------------------------------------------------- loop */

    private frame = (now: number) => {
        const dt = Math.min((now - this.last) / 1000, 0.05);
        this.last = now;
        this.raf = requestAnimationFrame(this.frame);
        this.tick(dt);
        this.render();
    };

    private tick(dt: number) {
        // Batch layout reads before any cursor, overlay, or reveal writes.
        if (this.geometryDirty) this.measure();
        this.time += dt;

        const sy = window.scrollY;
        const instant = Math.abs(sy - this.lastScroll) / Math.max(dt, 0.001);
        this.lastScroll = sy;
        this.scrollVel = Math.max(this.scrollVel * Math.exp(-dt * 1.4), this.scrollVel * 0.7 + instant * 0.3);
        this.frontier = Math.max(this.frontier, sy + window.innerHeight);

        // Anything the reader has already scrolled past is switched on rather
        // than queued — the swarm is decoration, never a gate on reading.
        for (const it of this.items) {
            if (it.state !== 'done' && it.y + it.h < sy - CATCHUP) {
                this.settle(it);
            }
        }

        const pool = this.available();
        // One explicit speed controls movement AND actions. Scrolling must not
        // suddenly accelerate typing independently of the reader's selection.
        this.tempo = this.phase === 'leaving' ? 1 : this.speed;

        if (this.phase === 'building' && this.done >= this.items.length) this.finish();

        // Once the crew has orbited the pointer for a beat, it walks off.
        if (this.phase === 'flocking' && this.time - this.flockSince > FLOCK_SECONDS) this.disperse();

        this.updateGuides(dt);

        this.spawnCooldown -= dt;
        const alive = this.agents.filter((a) => !a.leaving).length;

        // Crew size follows the work actually in front of it. With no tasks
        // unlocked the floor collapses to the residents, so an idle stretch
        // empties the screen instead of leaving a dozen cursors loitering.
        let want: number;
        if (this.phase === 'flocking') want = FLOCK_AGENTS;
        else if (this.phase !== 'building') want = 0;
        else if (pool.length === 0) want = RESIDENTS;
        else want = clamp(MIN_AGENTS + Math.floor(pool.length / 2) + Math.floor(this.scrollVel / 55), MIN_AGENTS, MAX_AGENTS);

        if (alive < want && this.spawnCooldown <= 0 && this.phase !== 'leaving' && this.phase !== 'gone') {
            const left = Math.random() < 0.5;
            const fresh = this.makeAgent(
                window.scrollX + (left ? -50 : window.innerWidth + 50),
                sy + rand(0.15, 0.85) * window.innerHeight,
            );
            // Latecomers to the finale join the orbit rather than hunting work.
            if (this.phase === 'flocking') fresh.flocking = true;
            this.agents.push(fresh);
            this.spawnCooldown = 0.05;
        }

        for (const a of this.agents) {
            if (a.item || a.leaving || a.flocking) continue;
            const it = this.claim(a, pool);
            if (!it) continue;
            pool.splice(pool.indexOf(it), 1);
            it.state = 'active';
            a.item = it;
            a.worked = true;
            a.idleFor = 0;
            a.gen = this.routineFor(a, it);
        }

        for (const a of [...this.agents]) {
            a.press = Math.max(0, a.press - dt * 6);
            a.tilt *= 1 - Math.min(1, dt * 9);

            if (a.flocking) {
                this.flock(a, dt);
                continue;
            }
            if (!a.item) {
                a.idleFor += dt;
                const crowd = this.agents.filter((m) => !m.leaving).length;
                if (!a.leaving && !a.resident && a.idleFor > 1.1 && crowd > want) {
                    a.leaving = true;
                    a.gen = null;
                }
                if (!a.gen) a.gen = a.leaving ? this.leave(a) : this.wander(a);
            }
            if (a.gen && a.gen.next(dt).done) {
                if (a.item) {
                    this.complete(a.item);
                    a.item = null;
                    a.overlay = null;
                    a.shape = 'arrow';
                }
                a.gen = null;
                if (a.leaving) {
                    if (a.worked) this.retired++;
                    this.agents.splice(this.agents.indexOf(a), 1);
                    this.sprites.get(a.id)?.remove();
                    this.sprites.delete(a.id);
                }
            }
        }

        if (this.phase === 'leaving' && this.agents.length === 0) this.phase = 'gone';

        this.emit();
    }

    private updateGuides(dt: number) {
        for (const g of this.guides) {
            if (!g.shown) continue;
            if (g.flash > 0) g.flash = Math.max(0, g.flash - dt * 1.6);
            const busy = g.deps.some((d) => d.state === 'active');
            const allDone = g.deps.every((d) => d.state === 'done');
            if (!busy && (allDone || this.time - g.shownAt > 6)) {
                g.opacity = Math.max(0, g.opacity - dt * 1.3);
            } else {
                g.opacity = Math.min(1, g.opacity + dt * 4);
            }
        }
    }

    /* -------------------------------------------------------- primitives */

    private *pause(seconds: number): Routine {
        let t = 0;
        while (t < seconds) t += (yield) * this.tempo;
    }

    /** Wall-clock pause. The exit should not speed up because the build did. */
    private *realPause(seconds: number): Routine {
        let t = 0;
        while (t < seconds) t += yield;
    }

    private *moveTo(
        a: Agent,
        tx: number,
        ty: number,
        o: {
            drag?: boolean;
            ease?: number;
            duration?: number;
            from?: () => { x: number; y: number };
            target?: () => { x: number; y: number };
            onStep?: () => void;
        } = {},
    ): Routine {
        let sx = a.x;
        let sy = a.y;
        const dx = tx - sx;
        const dy = ty - sy;
        const dist = Math.hypot(dx, dy);
        if (dist < 0.5) {
            a.x = tx;
            a.y = ty;
            o.onStep?.();
            return;
        }

        // Duration grows with the SQUARE ROOT of the distance and is capped
        // hard. A hand crossing the screen does not take ten times as long as
        // one crossing a card — it just moves faster. Scaling linearly is what
        // makes long travel read as a slow tween instead of a person.
        let duration = (o.duration ?? clamp(0.12 + Math.sqrt(dist) * 0.021, 0.14, 0.9)) / (o.ease ?? 1) / a.pace;

        // A bounded perpendicular arc. Capped in pixels, not as a fraction of
        // the distance, so a long move bows gently instead of swinging wide.
        const bend = o.drag ? 0 : (Math.random() < 0.5 ? -1 : 1) * rand(0.04, 0.13) * Math.min(dist, 620);

        let t = 0;
        let revision = this.layoutRevision;
        while (t < duration) {
            const dt = yield;
            const target = o.target?.() ?? { x: tx, y: ty };
            // Free travel retargets from its current position after a reflow.
            // Drags instead stay anchored at the same fraction of the live box.
            if (revision !== this.layoutRevision && !o.from) {
                sx = a.x;
                sy = a.y;
                t = 0;
                duration = (o.duration ?? clamp(0.12 + Math.sqrt(Math.hypot(target.x - sx, target.y - sy)) * 0.021, 0.14, 0.9)) / (o.ease ?? 1) / a.pace;
            }
            revision = this.layoutRevision;
            const origin = o.from?.() ?? { x: sx, y: sy };
            const dx = target.x - origin.x;
            const dy = target.y - origin.y;
            const distance = Math.hypot(dx, dy) || 1;
            t = Math.min(duration, t + dt * this.tempo);
            const k = t / duration;
            // A single continuous curve: switching curves at 15% used to jump
            // the pointer by roughly a third of its journey in one frame.
            const e = easeInOut(k);
            const off = Math.sin(Math.PI * e) * bend;
            const px = origin.x + dx * e - (dy / distance) * off;
            const py = origin.y + dy * e + (dx / distance) * off;
            // Tilt eases toward the direction of travel rather than snapping
            // to this frame's delta, which otherwise jitters at high tempo.
            a.tilt += (clamp((px - a.x) * 1.4, -11, 11) - a.tilt) * 0.25;
            a.x = px;
            a.y = py;
            o.onStep?.();
        }
        const target = o.target?.() ?? { x: tx, y: ty };
        a.x = target.x;
        a.y = target.y;
        o.onStep?.();
    }

    private *click(a: Agent, target?: () => { x: number; y: number }): Routine {
        a.press = 1;
        let elapsed = 0;
        while (elapsed < 0.1) {
            if (target) Object.assign(a, target());
            elapsed += (yield) * this.tempo;
        }
        if (target) Object.assign(a, target());
        a.press = 0;
    }

    /**
     * Resting. A slow drift to somewhere inside the readable middle of the
     * viewport, then a beat. Random walks relative to the current position
     * let cursors wander off the page and read as drift rather than waiting.
     */
    private *wander(a: Agent): Routine {
        const top = window.scrollY;
        const height = window.innerHeight;
        yield* this.moveTo(
            a,
            window.scrollX + rand(0.18, 0.82) * window.innerWidth,
            top + rand(0.2, 0.8) * height,
            { ease: 0.34 },
        );
        yield* this.pause(rand(0.4, 1.4));
    }

    private *leave(a: Agent): Routine {
        const left = a.x < window.scrollX + window.innerWidth / 2;
        // Staggered in wall-clock time, so a dispersing crew drains off the
        // edges over a couple of seconds instead of leaving on one frame.
        yield* this.realPause(rand(0, 1.1));
        yield* this.moveTo(
            a,
            window.scrollX + (left ? -80 : window.innerWidth + 80),
            a.y + rand(-90, 90),
            { ease: 0.5 },
        );
    }

    /* ----------------------------------------------------------- flocking */

    private flock(a: Agent, dt: number) {
        const target = this.pointer ? {
            x: this.pointer.x + window.scrollX,
            y: this.pointer.y + window.scrollY,
        } : {
            x: window.scrollX + window.innerWidth / 2,
            y: window.scrollY + window.innerHeight * 0.5,
        };

        // Agents hold document coordinates, so a reader who scrolls after the
        // build finishes would otherwise strand the flock a screen or more
        // away, chasing. Anyone left well outside the viewport re-enters from
        // the nearest edge instead of making the trip.
        const top = window.scrollY - 220;
        const bottom = window.scrollY + window.innerHeight + 220;
        if (a.y < top || a.y > bottom) {
            a.y = a.y < top ? top + rand(0, 90) : bottom - rand(0, 90);
            a.x = clamp(a.x, window.scrollX + 20, window.scrollX + window.innerWidth - 20);
            a.vx = 0;
            a.vy = 0;
        }
        const dx = target.x - a.x;
        const dy = target.y - a.y;
        const dist = Math.hypot(dx, dy) || 1;
        // Orbit rather than collapse: steer toward a ring around the pointer.
        const want = a.orbit;
        const pull = (dist - want) * 2.2;
        const nx = dx / dist;
        const ny = dy / dist;
        const tangentX = -ny * a.curl * 1.6;
        const tangentY = nx * a.curl * 1.6;
        a.vx += (nx * pull + tangentX * want) * dt;
        a.vy += (ny * pull + tangentY * want) * dt;

        // Light separation so the ring does not fuse into one blob.
        for (const other of this.agents) {
            if (other === a) continue;
            const ox = a.x - other.x;
            const oy = a.y - other.y;
            const d2 = ox * ox + oy * oy;
            // Keep roughly a name-tag apart, or the labels stack into a block.
            if (d2 > 0 && d2 < 6400) {
                const f = (6400 - d2) / 6400;
                a.vx += (ox / Math.sqrt(d2)) * f * 560 * dt;
                a.vy += (oy / Math.sqrt(d2)) * f * 560 * dt;
            }
        }

        const damp = Math.exp(-dt * 3.1);
        a.vx *= damp;
        a.vy *= damp;
        a.tilt = clamp(a.vx * 0.02, -10, 10);
        a.x += a.vx * dt;
        a.y += a.vy * dt;
    }

    /* ----------------------------------------------------------- routines */

    private routineFor(a: Agent, it: SwarmItem): Routine {
        if (it.master) return this.duplicate(a, it);
        switch (it.kind) {
            case 'text':
                return this.typeText(a, it);
            case 'image':
                return this.drawImage(a, it);
            case 'line':
                return this.drawLine(a, it);
            case 'chip':
                return this.popChip(a, it);
            default:
                return this.drawRect(a, it);
        }
    }

    /** Where a drag should finish so an oversized box doesn't throw the cursor off screen. */
    private dragCorner(it: SwarmItem) {
        const maxX = Math.max(it.x, window.scrollX + window.innerWidth - 28);
        const maxY = Math.max(it.y, window.scrollY + window.innerHeight - 28);
        return { x: Math.min(it.x + it.w, maxX), y: Math.min(it.y + it.h, maxY) };
    }

    private *drawRect(a: Agent, it: SwarmItem): Routine {
        a.shape = 'cross';
        yield* this.moveTo(a, it.x, it.y, { target: () => ({ x: it.x, y: it.y }) });
        yield* this.click(a, () => ({ x: it.x, y: it.y }));

        const corner = this.dragCorner(it);
        const paint = (w: number, h: number) => {
            a.overlay = {
                box: { x: it.x, y: it.y, w, h },
                badge: w >= 64 ? `${Math.round(w)} × ${Math.round(h)}` : undefined,
                accent: a.color,
            };
        };
        paint(0, 0);
        yield* this.moveTo(a, corner.x, corner.y, {
            drag: true,
            ease: 0.8,
            from: () => ({ x: it.x, y: it.y }),
            target: () => this.dragCorner(it),
            onStep: () => paint(Math.max(0, a.x - it.x), Math.max(0, a.y - it.y)),
        });

        // Release commits the surface. Nothing keeps growing after the hand stops.
        this.complete(it);
        a.shape = 'arrow';
        a.overlay = { box: { x: it.x, y: it.y, w: it.w, h: it.h }, handles: true, accent: SELECT_BLUE };
        yield* this.pause(0.22);
    }

    private *drawImage(a: Agent, it: SwarmItem): Routine {
        a.shape = 'cross';
        yield* this.moveTo(a, it.x, it.y, { target: () => ({ x: it.x, y: it.y }) });
        // Lazy images must have pixels available when the pointer paints them.
        while (it.el instanceof HTMLImageElement && !it.el.complete) yield;
        yield* this.click(a, () => ({ x: it.x, y: it.y }));

        const corner = this.dragCorner(it);
        it.el.style.clipPath = 'inset(0 100% 100% 0)';
        it.el.classList.add('sw-on');
        yield* this.moveTo(a, corner.x, corner.y, {
            drag: true,
            ease: 0.7,
            from: () => ({ x: it.x, y: it.y }),
            target: () => this.dragCorner(it),
            onStep: () => {
                const w = clamp(a.x - it.x, 0, it.w);
                const h = clamp(a.y - it.y, 0, it.h);
                // The same pointer sample controls both outline and image clip.
                it.el.style.clipPath = `inset(0px ${it.w - w}px ${it.h - h}px 0px)`;
                a.overlay = {
                    box: { x: it.x, y: it.y, w, h },
                    badge: w >= 64 ? `${Math.round(w)} × ${Math.round(h)}` : undefined,
                    accent: a.color,
                };
            },
        });

        a.shape = 'arrow';
        a.overlay = { box: { x: it.x, y: it.y, w: it.w, h: it.h }, handles: true, accent: SELECT_BLUE };
        this.complete(it);
        yield* this.pause(0.2);
    }

    private *drawLine(a: Agent, it: SwarmItem): Routine {
        a.shape = 'pen';
        const horizontal = it.w >= it.h;
        const x2 = horizontal ? it.x + it.w : it.x;
        const y2 = horizontal ? it.y : it.y + it.h;
        yield* this.moveTo(a, it.x, it.y, { target: () => ({ x: it.x, y: it.y }) });
        yield* this.click(a, () => ({ x: it.x, y: it.y }));
        a.overlay = { path: [{ x: it.x, y: it.y }, { x: it.x, y: it.y }], accent: a.color };
        it.el.style.clipPath = horizontal ? 'inset(0 100% 0 0)' : 'inset(0 0 100% 0)';
        it.el.classList.add('sw-on');
        yield* this.moveTo(a, x2, y2, {
            drag: true,
            ease: 1.3,
            from: () => ({ x: it.x, y: it.y }),
            target: () => ({ x: horizontal ? it.x + it.w : it.x, y: horizontal ? it.y : it.y + it.h }),
            onStep: () => {
                a.overlay = { path: [{ x: it.x, y: it.y }, { x: a.x, y: a.y }], accent: a.color };
                const travelled = horizontal
                    ? clamp((a.x - it.x) / Math.max(it.w, 1), 0, 1)
                    : clamp((a.y - it.y) / Math.max(it.h, 1), 0, 1);
                it.el.style.clipPath = horizontal
                    ? `inset(0 ${(1 - travelled) * 100}% 0 0)`
                    : `inset(0 0 ${(1 - travelled) * 100}% 0)`;
            },
        });
        yield* this.click(a, () => ({ x: horizontal ? it.x + it.w : it.x, y: horizontal ? it.y : it.y + it.h }));
        this.complete(it);
        a.shape = 'arrow';
    }

    private *popChip(a: Agent, it: SwarmItem): Routine {
        yield* this.moveTo(a, it.x + it.w / 2, it.y + it.h / 2, {
            ease: 1.3,
            target: () => ({ x: it.x + it.w / 2, y: it.y + it.h / 2 }),
        });
        yield* this.click(a, () => ({ x: it.x + it.w / 2, y: it.y + it.h / 2 }));
        this.complete(it);
        yield* this.pause(0.1);
    }

    private *typeText(a: Agent, it: SwarmItem): Routine {
        const guide = this.guides.find((g) => Math.abs(g.at - it.x) < 1.5);
        a.shape = 'arrow';
        yield* this.moveTo(a, it.x, it.y, { target: () => ({ x: it.x, y: it.y }) });
        a.shape = 'cross';
        yield* this.click(a, () => ({ x: it.x, y: it.y }));

        // Show alignment feedback only after this agent reaches the text frame.
        if (guide && !guide.shown) {
            guide.shown = true;
            guide.shownAt = this.time;
            guide.opacity = 0;
            guide.flash = 1;
        }

        if (guide) guide.flash = 1;

        const corner = this.dragCorner(it);
        yield* this.moveTo(a, corner.x, Math.min(it.y + it.h, corner.y), {
            drag: true,
            ease: 1.1,
            from: () => ({ x: it.x, y: it.y }),
            target: () => this.dragCorner(it),
            onStep: () => {
                a.overlay = {
                    box: { x: it.x, y: it.y, w: Math.max(0, a.x - it.x), h: Math.max(0, a.y - it.y) },
                    accent: a.color,
                };
            },
        });

        it.el.classList.add('sw-on');
        for (let index = 0; index < it.spans.length; index++) {
            const span = it.spans[index];
            const rect = () => it.spanRects[index];
            const start = () => ({ x: rect().x, y: rect().y + rect().h / 2 });
            const end = () => ({ x: rect().x + rect().w, y: rect().y + rect().h / 2 });

            // Return to the start of the line BEFORE typing. This also handles
            // a wrapped heading; it never types while travelling back across it.
            if (index === 0 || Math.abs(a.y - start().y) > rect().h / 2) {
                a.shape = 'arrow';
                a.overlay = { box: { x: it.x, y: it.y, w: it.w, h: it.h }, accent: a.color };
                yield* this.moveTo(a, start().x, start().y, { target: start });
            }

            yield* this.moveTo(a, end().x, end().y, {
                drag: true,
                duration: clamp((span.textContent?.length ?? 1) * 0.045, 0.045, 0.18),
                from: start,
                target: end,
                onStep: () => {
                    a.shape = 'ibeam';
                    a.tilt = 0;
                    a.overlay = {
                        box: { x: it.x, y: it.y, w: it.w, h: it.h },
                        caret: { x: a.x, y: a.y - rect().h / 2, h: rect().h },
                        accent: a.color,
                    };
                },
            });
            // The arriving pointer, caret, and newly visible unit share a frame.
            span.classList.add('on');
            yield;
        }

        a.shape = 'arrow';
        a.overlay = { box: { x: it.x, y: it.y, w: it.w, h: it.h }, handles: true, accent: SELECT_BLUE };
        this.complete(it);
        yield* this.pause(0.18);
    }

    /**
     * A repeated card: select the master, ⌥-drag a copy into place with the
     * red spacing measurement between them, then let the copy's own content in.
     */
    private *duplicate(a: Agent, it: SwarmItem): Routine {
        const master = it.master!;
        a.shape = 'arrow';
        yield* this.moveTo(a, master.x + master.w / 2, master.y + master.h / 2, {
            target: () => ({ x: master.x + master.w / 2, y: master.y + master.h / 2 }),
        });
        yield* this.click(a, () => ({ x: master.x + master.w / 2, y: master.y + master.h / 2 }));
        a.overlay = { box: { x: master.x, y: master.y, w: master.w, h: master.h }, handles: true, accent: SELECT_BLUE };
        yield* this.pause(0.12);

        a.shape = 'dup';
        yield* this.moveTo(a, it.x + it.w / 2, it.y + it.h / 2, {
            drag: true,
            ease: 0.85,
            from: () => ({ x: master.x + master.w / 2, y: master.y + master.h / 2 }),
            target: () => ({ x: it.x + it.w / 2, y: it.y + it.h / 2 }),
            onStep: () => {
                const x = a.x - master.w / 2;
                const y = a.y - master.h / 2;
                const horizontal = Math.abs(it.x - master.x) > Math.abs(it.y - master.y);
                const forward = horizontal ? x >= master.x : y >= master.y;
                const gap = horizontal
                    ? Math.max(0, forward ? x - master.x - master.w : master.x - x - master.w)
                    : Math.max(0, forward ? y - master.y - master.h : master.y - y - master.h);
                a.overlay = {
                    box: { x, y, w: master.w, h: master.h },
                    accent: MEASURE_RED,
                    measure: horizontal
                        ? {
                              x: forward ? master.x + master.w : x + master.w,
                              y: master.y + master.h / 2,
                              w: gap,
                              h: 0,
                              text: String(Math.round(gap)),
                          }
                        : {
                              x: master.x + master.w / 2,
                              y: forward ? master.y + master.h : y + master.h,
                              w: 0,
                              h: gap,
                              text: String(Math.round(gap)),
                          },
                };
            },
        });

        a.shape = 'arrow';
        a.overlay = { box: { x: it.x, y: it.y, w: it.w, h: it.h }, handles: true, accent: SELECT_BLUE };
        this.complete(it);
        yield* this.pause(0.16);
    }

    /* ------------------------------------------------------------ render */

    private render() {
        const ox = window.scrollX;
        const oy = window.scrollY;

        // --- cursors
        for (const a of this.agents) {
            let el = this.sprites.get(a.id);
            if (!el) {
                el = document.createElement('div');
                el.className = 'sw-cursor';
                el.innerHTML =
                    `<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">${cursorSprite(a.shape, a.color)}</svg>` +
                    `<span class="sw-tag" style="background:${a.color}">${a.name}</span>`;
                el.dataset.shape = a.shape;
                this.stage.cursors.appendChild(el);
                this.sprites.set(a.id, el);
            }
            if (el.dataset.shape !== a.shape) {
                el.dataset.shape = a.shape;
                const svg = el.firstElementChild as SVGElement;
                svg.innerHTML = cursorSprite(a.shape, a.color);
            }
            const [hx, hy] = HOTSPOT[a.shape];
            const scale = 1 - a.press * 0.16;
            el.style.transformOrigin = `${hx}px ${hy}px`;
            el.style.transform =
                `translate3d(${(a.x - ox - hx).toFixed(2)}px,${(a.y - oy - hy).toFixed(2)}px,0) ` +
                `rotate(${a.tilt.toFixed(2)}deg) scale(${scale.toFixed(3)})`;
        }

        // --- vectors (selection boxes, guides, pen paths, measurements)
        const parts: string[] = [];
        for (const g of this.guides) {
            if (g.opacity <= 0.01) continue;
            const x = g.at - ox;
            parts.push(
                `<line x1="${x}" y1="0" x2="${x}" y2="100%" stroke="${MEASURE_RED}" stroke-width="1" opacity="${(g.opacity * (0.45 + g.flash * 0.55)).toFixed(2)}"/>`,
            );
        }
        for (const a of this.agents) {
            const o = a.overlay;
            if (!o) continue;
            const accent = o.accent || a.color;
            if (o.box) {
                const { x, y, w, h } = o.box;
                parts.push(
                    `<rect x="${(x - ox).toFixed(1)}" y="${(y - oy).toFixed(1)}" width="${Math.max(0, w).toFixed(1)}" height="${Math.max(0, h).toFixed(1)}" fill="none" stroke="${accent}" stroke-width="1"/>`,
                );
                if (o.handles) {
                    for (const [cx, cy] of [
                        [x, y],
                        [x + w, y],
                        [x, y + h],
                        [x + w, y + h],
                    ]) {
                        parts.push(
                            `<rect x="${(cx - ox - 2.5).toFixed(1)}" y="${(cy - oy - 2.5).toFixed(1)}" width="5" height="5" fill="#fff" stroke="${accent}" stroke-width="1"/>`,
                        );
                    }
                }
            }
            if (o.caret) {
                parts.push(
                    `<rect class="sw-caret" x="${(o.caret.x - ox).toFixed(1)}" y="${(o.caret.y - oy).toFixed(1)}" width="1.6" height="${o.caret.h.toFixed(1)}" fill="${accent}"/>`,
                );
            }
            if (o.path && o.path.length > 1) {
                const d = o.path.map((p, i) => `${i ? 'L' : 'M'}${(p.x - ox).toFixed(1)} ${(p.y - oy).toFixed(1)}`).join(' ');
                parts.push(`<path d="${d}" fill="none" stroke="${accent}" stroke-width="1.4"/>`);
                for (const p of o.path) {
                    parts.push(
                        `<rect x="${(p.x - ox - 2.5).toFixed(1)}" y="${(p.y - oy - 2.5).toFixed(1)}" width="5" height="5" fill="#fff" stroke="${accent}" stroke-width="1"/>`,
                    );
                }
            }
            if (o.measure) {
                const m = o.measure;
                const x1 = m.x - ox;
                const y1 = m.y - oy;
                parts.push(
                    `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${(x1 + m.w).toFixed(1)}" y2="${(y1 + m.h).toFixed(1)}" stroke="${MEASURE_RED}" stroke-width="1"/>`,
                );
            }
        }
        const vector = parts.join('');
        if (vector !== this.vectorCache) {
            this.stage.vector.innerHTML = vector;
            this.vectorCache = vector;
        }

        // --- badges (size readouts and spacing numbers)
        const badges: string[] = [];
        for (const a of this.agents) {
            const o = a.overlay;
            if (!o) continue;
            if (o.badge && o.box) {
                badges.push(
                    `<i style="transform:translate3d(${(o.box.x - ox + o.box.w / 2).toFixed(1)}px,${(o.box.y - oy + o.box.h + 8).toFixed(1)}px,0) translateX(-50%);background:${o.accent || a.color}">${o.badge}</i>`,
                );
            }
            if (o.measure) {
                badges.push(
                    `<i class="sw-measure" style="transform:translate3d(${(o.measure.x - ox + o.measure.w / 2).toFixed(1)}px,${(o.measure.y - oy + o.measure.h / 2).toFixed(1)}px,0) translateX(-50%)">${o.measure.text}</i>`,
                );
            }
        }
        const badgeHtml = badges.join('');
        if (badgeHtml !== this.badgeCache) {
            this.stage.badges.innerHTML = badgeHtml;
            this.badgeCache = badgeHtml;
        }
    }
}
