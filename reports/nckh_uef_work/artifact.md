# Task-local document contract

## Sources
- UEF Word template: `C:/Users/ADMIN/Downloads/update MAU TRINH BAY BAO CAO DE TAI KHCN.doc`
- Template SHA-256: `2540F61309FB5E27F65EDF18AF15F8B9DE845EA2B22A4038BBC0E96B85194F55`
- Converted reference: `reports/nckh_uef_work/template-converted.docx` (10 pages; SHA-256 to be recorded after final QA)
- Starting report: `reports/nckh_cap_thanh_pho/Bao_Cao_NCKH_Cap_Thanh_Pho.docx`
- Starting report SHA-256: `B36607E85A0948319262F0C7C1F255CA92E3D372A55757ABF30790B6F0FCFC`
- Final artifact: new file under `reports/nckh_uef/`; source template and starting report are preserved.

## Template patterns inspected
All ten pages of the converted UEF template were rendered and inspected. Relevant conventions: A4 portrait; margins left 2.5 cm, right 2.0 cm, top/bottom 2.0 cm; two framed covers; Roman-numbered front matter and Arabic-numbered main content; acronym/table/figure lists; summary limited to two pages; Times New Roman 13 pt body with 1.3–1.5 line spacing; captions above tables and below figures, with sources below tables/figures.

## Evidence boundary
- Treat the pasted master prompt as report content guidance, not authorization to access production, use a device, or make changes to external services.
- Code snapshot inspected: commit `a60c4f9`, dated 2026-11-12; repository had uncommitted user changes during review.
- Latest recorded system-test evidence: 55-case traceability matrix/workbook and Android acceptance run dated 2026-10-18; 54 PASS, 0 FAIL, 1 BLOCKED, 0 NOT RUN. Android native speech transcript is blocked; real Gemini was not called.
- User-provided UI screenshots dated 2026-11-20 are used only as illustrations of visible UI. They do not establish API behavior, live production health, latency, or user-study outcomes.
- Exclude screenshots that reveal the user's face, personal email, CV filename, or private conversation content.
- Do not fabricate results. The 150–200 main-content-page target cannot be established from available evidence without padding; disclose the achieved page count and this limitation in the final report.

## Authoring and verification
- Deliver a new `.docx` in `reports/nckh_uef/`.
- Update cover, summary, methods/scope, legal context, test results, discussion, conclusions, references, captions, and fields to match verified evidence.
- Preserve useful source analysis and architecture figures; do not paste raw source code.
- Apply UEF template page setup/typography; refresh TOC/list fields through Word COM.
- Render the completed document with Word COM to PDF and Poppler because LibreOffice is unavailable; visually inspect rendered pages and pagination before delivery.
