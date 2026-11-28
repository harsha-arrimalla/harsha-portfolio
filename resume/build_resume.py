"""Build the public résumé. Run from any directory; accepts an optional output path."""

from pathlib import Path
import sys

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import SimpleDocTemplate, Paragraph, KeepTogether

BASE = Path(__file__).resolve().parent
OUTPUT = Path(sys.argv[1]) if len(sys.argv) > 1 else BASE.parent / 'public' / 'Harshavardhan_Arrimalla_Product_Designer.pdf'

for name, filename in [('Body', 'IS-Regular.ttf'), ('BodyBold', 'IS-SemiBold.ttf'), ('Display', 'ArchivoExp-Bold.ttf')]:
    pdfmetrics.registerFont(TTFont(name, str(BASE / 'fonts' / filename)))
pdfmetrics.registerFontFamily('Body', normal='Body', bold='BodyBold', italic='Body', boldItalic='BodyBold')

INK = colors.HexColor('#0F1115')
MUTED = colors.HexColor('#545C67')
ACCENT = colors.HexColor('#2433E8')
body = ParagraphStyle('body', fontName='Body', fontSize=9.5, leading=13, textColor=INK, spaceAfter=5)
heading = ParagraphStyle('section', parent=body, fontName='BodyBold', fontSize=10, textColor=ACCENT, spaceBefore=11, spaceAfter=6)
job_style = ParagraphStyle('job', parent=body, fontName='BodyBold', fontSize=10, spaceBefore=5, spaceAfter=4)
small = ParagraphStyle('small', parent=body, fontSize=8.6, leading=12, textColor=MUTED)
title = ParagraphStyle('name', parent=body, fontName='Display', fontSize=21, leading=26, spaceAfter=6)

story = []


def paragraph(text, style=body):
    story.append(Paragraph(text, style))


def job(name, dates, bullets):
    header = Paragraph(f'{name}<br/><font color="#545C67" size="8.6">{dates}</font>', job_style)
    # Keep each role's heading with its first paragraph when a future edit adds a page.
    story.append(KeepTogether([header, Paragraph(bullets[0], body)]))
    for bullet in bullets[1:]:
        paragraph(bullet)


paragraph('Harshavardhan Arrimalla', title)
paragraph('Senior Product Designer · Enterprise workflows &amp; AI products', job_style)
paragraph('Hyderabad, India · arrimallaharshavardhan@gmail.com · +91 86392 01394', small)
paragraph('<link href="https://harsha-portfolio-henna.vercel.app" color="#2433E8">Portfolio</link> · '
          '<link href="https://www.linkedin.com/in/harshavardhan-arrimalla-a557141a2/" color="#2433E8">LinkedIn</link> · '
          '<link href="https://github.com/harsha-arrimalla" color="#2433E8">GitHub</link>', small)

paragraph('PROFILE', heading)
paragraph('Product designer with 4+ years across travel, enterprise software, and regulated banking. '
          'I use research and funnel data to locate friction, work with product and engineering teams on trade-offs, '
          'and carry interaction decisions through implementation. On independent projects, I also build working software.')

paragraph('EXPERIENCE', heading)
job('Senior Product Designer · Mondee', 'July 2023 — Present · Hyderabad', [
    '<b>Aarna — creator onboarding and traveler discovery.</b> Worked in a two-designer team with full-stack and AI engineers. '
    'Combined brochure OCR, conversational drafting, and direct form editing. After launch, monthly published listings grew from '
    'approximately 350 to 1,100; creator step-two abandonment fell from 62% to 37% across matched 90-day GA4 windows. '
    'The marketplace reached 10.4K cumulative signups in six months.',
    '<b>Miraee — enterprise AI travel.</b> Designed comparison, policy exceptions, trip approval, and booking-recovery flows with '
    'two PMs, six full-stack engineers, and two AI/ML engineers. Six enterprise organizations went live in the first quarter after '
    'general availability. A five-person moderated retest informed inline policy-badge placement.',
    '<b>B2B booking and shared patterns.</b> Designed flight comparison, fare-rule inspection, package views, and mobile checkout. '
    'Built shared tokens and components; reviewed production builds with engineering to preserve interaction details.',
])
job('UI/UX Designer · Virtusa', 'November 2022 — July 2023', [
    'Owned 3–4 regulated banking workflows from requirements and wireframes through high-fidelity UI, prototypes, and annotated '
    'specifications for an offshore engineering team, emphasizing hierarchy and error prevention.',
])
job('UI Designer · GlobalLogic', 'February 2022 — November 2022', [
    'Delivered 30+ screens and interactive prototypes across 6+ Agile sprints, contributing reusable patterns to the shared design library.',
])
job('Graphic &amp; Motion Designer · Prime Pixel', 'January 2019 — December 2021', [
    'Visual design and motion graphics in After Effects, Illustrator, and Blender.',
])

paragraph('INDEPENDENT PRODUCT', heading)
paragraph('<b>Hita — designed and built.</b> Implemented a working travel companion across Next.js, React Native, Fastify, '
          'Supabase, and Claude API orchestration. Six friends-and-family testers tried it over two weekends; difficulty finding '
          'location sharing led to persistent SOS and Family Share controls. <link href="https://aihita.in" color="#2433E8">aihita.in</link>')

paragraph('SKILLS', heading)
paragraph('<b>Design:</b> Figma, information architecture, interaction design, design systems, dense enterprise interfaces, accessibility, prototyping, design QA.<br/>'
          '<b>Research:</b> Discovery interviews, workflow observation, usability testing, funnel analytics.<br/>'
          '<b>Build:</b> React, Next.js, TypeScript, React Native, Supabase, Claude API, code-based prototyping.', small)

paragraph('EDUCATION', heading)
paragraph('B.Sc. Computer Science · Purvanchal University · 2015–2018<br/>'
          'UI/UX Design Certification · Prism Multimedia · 2021', small)

document = SimpleDocTemplate(str(OUTPUT), pagesize=A4, leftMargin=42, rightMargin=42,
                             topMargin=30, bottomMargin=30, title='Harshavardhan Arrimalla — Senior Product Designer',
                             author='Harshavardhan Arrimalla')
document.build(story)
print(f'Wrote {OUTPUT}')
