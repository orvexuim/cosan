# COSAN — Project Presentation

Deliverables for presenting COSAN to a professor, investor, technical audience or partner.

## Files
- `COSAN_Presentation.pptx` — 14 slides, editable shapes and text, speaker notes on every slide.
- `COSAN_Presentation.pdf` — PDF export generated from the same layout spec as the PPTX.
- `COSAN_Executive_Summary.pdf` — one-page summary (overview, features, stack, status, next steps).
- `COSAN_Speaker_Notes.md` — what to say per slide plus transitions.
- `assets/` — conceptual UI visuals (storefront, admin overview, product list, upload form).
- `build.py` / `extras.py` — regenerate the deck and summary (python-pptx + reportlab + Pillow + PyMuPDF).

## Regenerate
```
pip install python-pptx reportlab pillow pymupdf
python3 build.py     # PPTX + PDF
python3 extras.py    # QC render, executive summary, speaker notes
```

## Honesty notes
- UI images are **conceptual visuals**, not live screenshots (no browser was available in the build environment).
- No revenue, customer, sales or deployment claims are made. COSAN is not publicly launched.
- Test figures (160 passed / 0 failed / 1 skipped) were verified against the repository.
- Cloudinary uploads are implemented but not yet verified end-to-end (credentials required).
