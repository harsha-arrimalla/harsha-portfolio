# harsha-portfolio

The source of [Harsha Arrimalla's](https://github.com/harsha-arrimalla) portfolio — a
Next.js site led by three shipped product-design case studies: Aarna, Miraee,
and Mondee. Hita is presented as an independent working product; Equora, Pranik,
and Qualifyze sit in a separate explorations section.

It is published openly because the most reusable part isn't the visual design:
it's the **case study data model**. Each project is one typed object covering context,
discovery, system architecture, a screen-by-screen walkthrough, the decisions
that were argued over (with evidence, trade-off and impact), explorations that
were killed, validation, outcomes and a reflection. One renderer draws all of
them. Fork it if you want to write case studies that way.

## Stack

| | |
|---|---|
| Framework | Next.js 14 (App Router) |
| Language | TypeScript |
| Styling | Plain CSS with custom properties — no CSS framework |
| Motion | GSAP + ScrollTrigger, Lenis for inertial scrolling |
| Fonts | Archivo (variable width), Instrument Sans, IBM Plex Mono |
| Runtime deps | `next`, `react`, `react-dom`, `gsap`, `lenis`, `@vercel/analytics` |

No Tailwind or component library. Light and dark themes share semantic tokens.
The cursor-building animation autoplays on desktop homepage loads and skips
reduced-motion, touch, and narrow-screen environments. Skip reveals the page;
the footer replay link starts a fresh homepage load.
The older homepage remains at `/classic`.

## Run it

```bash
npm install
npm run dev     # http://localhost:3000
```

```bash
npm run build   # production build
npm run start   # serve the build
npm run typecheck
npm run lint
```

### Animation regression checks

```bash
npx playwright install chromium
npm run build
npm run start -- --port 3100
# In another terminal:
npm run test:swarm
```

Set `PORTFOLIO_URL` to test another local preview. The browser checks compare
rendered cursor hotspots, text reveal positions, image clips, drag outlines,
and badge placement at 1× and 3× (with CPU throttling). They also exercise
resize/font reflow, scroll catch-up, Skip/Escape, and reduced-motion changes.

Node 18 or newer.

## Layout

```
app/
  layout.tsx            Root layout, fonts, theme bootstrap
  page.tsx              Home (server component; fetches GitHub stats)
  globals.css           Design tokens + site styles
  case-study.css        Case study plate styles
  projects/<slug>/      One route per case study
components/
  Header.tsx            Scroll-aware nav + theme toggle
  Preloader.tsx         Intro counter, once per session
  Smooth.tsx            Lenis + ScrollTrigger wiring
  Cursor.tsx            Blend-mode cursor with [data-cursor] labels
  site/SwarmHome.tsx    Work-first homepage, independent builds, experience
  HomePage.tsx          Legacy /classic homepage
  CaseStudy.tsx         Decisions and outcomes, with optional research/screens
  Footer.tsx            Contact + directory
lib/
  site.ts               Name, contact details, links — edit this first
  caseStudiesData.ts    All seven case studies, typed
  openSource.ts         Curated repo list + live GitHub merge
public/
  images/projects/...   Case study screenshots
```

## Making it yours

1. **`lib/site.ts`** — name, role, location, email, résumé path, social links.
   Nothing else hardcodes these.
2. **`lib/caseStudiesData.ts`** — replace the `CASE_STUDIES` array. The
   `CaseStudyData` interface at the top of the file documents every field;
    `overview` adds a concise problem/contribution/evidence summary, `card` holds
    homepage framing, and `explorations` is optional. Decision visuals can use
    an image or an explicitly labeled workflow summary.
3. **`app/projects/<slug>/`** — one folder per case study: a `page.tsx` that
   calls `getCaseStudyBySlug('<slug>')` and a `layout.tsx` holding the page
   metadata.
4. **`lib/openSource.ts`** — the `FEATURED` array names which GitHub repos
    appear and what each blurb says. Repository data is fetched at build time
    and revalidated hourly; if the API is unreachable the curated entries still
    render. The current homepage omits star counts.
5. **Design tokens** — the `:root` block at the top of `app/globals.css` holds
   the dark palette, type and spacing; the two blocks below it mirror the light
   palette. Nothing in the site uses a literal colour.
   Add `data-cursor="Label"` to any element to give the custom cursor a label.
6. **Images** — drop them in `public/images/projects/<slug>/` and reference them
   by path from the case study data.

## Deploying

Review `CONTENT_REVIEW.md` for outstanding project evidence and factual questions.
The résumé generator in `resume/` updates the public download; see its README.

Deploys as a standard Next.js app. On Vercel, import the repo and accept the
defaults; the home page is statically generated and revalidated hourly so the
GitHub stats stay current. No environment variables are required.

The GitHub API is called unauthenticated (60 requests/hour per IP). That is
plenty for hourly revalidation, and a failed call degrades gracefully.

## License

[MIT](LICENSE) for the code.

The case study content, written copy, screenshots and résumé in `public/` are
**not** covered by the MIT license — they are Harsha's work and remain
© Harsha Arrimalla, all rights reserved. Fork the structure, bring your own
projects.
