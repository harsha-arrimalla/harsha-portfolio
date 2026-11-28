# Résumé

The public résumé uses Archivo and Instrument Sans from the site's type system.
Its copy is maintained here; review it alongside `lib/content.ts` and
`lib/caseStudiesData.ts` whenever roles, project scope, or metrics change.

```bash
python3 -m venv .venv
./.venv/bin/pip install reportlab
./.venv/bin/python build_resume.py      # updates ../public/Harshavardhan_Arrimalla_Product_Designer.pdf
```

The script runs from any directory and accepts an optional output path.
After editing, inspect the generated PDF for pagination, readable text, and
working links. Paragraph layout wraps text instead of drawing beyond the page.

`fonts/` holds static instances cut from the Google Fonts variable files
(Archivo at wdth 122/114, Instrument Sans at wght 400/600) because reportlab
cannot read variable axes. Regenerate them with fontTools' `instancer` if you
change weights. All fonts are SIL OFL.
