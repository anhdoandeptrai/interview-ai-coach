from pathlib import Path
import re
from docx import Document
from docx.enum.section import WD_SECTION
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_BREAK
from docx.enum.table import WD_TABLE_ALIGNMENT, WD_CELL_VERTICAL_ALIGNMENT
from docx.shared import Inches, Pt, RGBColor
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.enum.style import WD_STYLE_TYPE

ROOT = Path('/Users/ducdeptrai/Desktop/Interview')
SRC = ROOT / 'docs/BAO_CAO_TONG_HOP_TAP_TRUNG.md'
OUT = ROOT / 'docs/BAO_CAO_TONG_HOP_CAU_TRUC_TINH_NANG_UI_USER_STORY.docx'

PLUM = '3A1D2D'
PINK = 'D62F6B'
PALE = 'FFF4F8'
PALE_ALT = 'FBF8FA'
GRAY = 'D9D9D9'
TEXT = '222222'


def set_cell_shading(cell, fill):
    tc_pr = cell._tc.get_or_add_tcPr()
    shd = tc_pr.find(qn('w:shd'))
    if shd is None:
        shd = OxmlElement('w:shd')
        tc_pr.append(shd)
    shd.set(qn('w:fill'), fill)


def set_cell_margins(cell, top=90, start=100, bottom=90, end=100):
    tc = cell._tc
    tc_pr = tc.get_or_add_tcPr()
    tc_mar = tc_pr.first_child_found_in('w:tcMar')
    if tc_mar is None:
        tc_mar = OxmlElement('w:tcMar')
        tc_pr.append(tc_mar)
    for m, v in [('top', top), ('start', start), ('bottom', bottom), ('end', end)]:
        node = tc_mar.find(qn(f'w:{m}'))
        if node is None:
            node = OxmlElement(f'w:{m}')
            tc_mar.append(node)
        node.set(qn('w:w'), str(v))
        node.set(qn('w:type'), 'dxa')


def set_table_borders(table):
    tbl = table._tbl
    tbl_pr = tbl.tblPr
    borders = tbl_pr.first_child_found_in('w:tblBorders')
    if borders is None:
        borders = OxmlElement('w:tblBorders')
        tbl_pr.append(borders)
    for edge in ('top', 'left', 'bottom', 'right', 'insideH', 'insideV'):
        tag = f'w:{edge}'
        element = borders.find(qn(tag))
        if element is None:
            element = OxmlElement(tag)
            borders.append(element)
        element.set(qn('w:val'), 'single')
        element.set(qn('w:sz'), '4')
        element.set(qn('w:space'), '0')
        element.set(qn('w:color'), GRAY)


def set_repeat_table_header(row):
    tr_pr = row._tr.get_or_add_trPr()
    tbl_header = OxmlElement('w:tblHeader')
    tbl_header.set(qn('w:val'), 'true')
    tr_pr.append(tbl_header)


def set_row_cant_split(row):
    tr_pr = row._tr.get_or_add_trPr()
    cant_split = OxmlElement('w:cantSplit')
    cant_split.set(qn('w:val'), 'true')
    tr_pr.append(cant_split)


def set_run_font(run, name='Arial', size=10.5, bold=False, color=TEXT, italic=False):
    run.font.name = name
    run._element.get_or_add_rPr().rFonts.set(qn('w:ascii'), name)
    run._element.get_or_add_rPr().rFonts.set(qn('w:hAnsi'), name)
    run.font.size = Pt(size)
    run.font.bold = bold
    run.font.italic = italic
    run.font.color.rgb = RGBColor.from_string(color)


def add_inline_runs(paragraph, text, base_size=10.5):
    parts = re.split(r'(`[^`]+`|\*\*[^*]+\*\*)', text)
    for part in parts:
        if not part:
            continue
        if part.startswith('**') and part.endswith('**'):
            run = paragraph.add_run(part[2:-2])
            set_run_font(run, size=base_size, bold=True)
        elif part.startswith('`') and part.endswith('`'):
            run = paragraph.add_run(part[1:-1])
            set_run_font(run, name='Courier New', size=base_size - 0.4, color=PLUM)
        else:
            run = paragraph.add_run(part)
            set_run_font(run, size=base_size)


def add_paragraph(doc, text='', style=None, align=None, space_after=5, keep=False):
    p = doc.add_paragraph(style=style)
    if align is not None:
        p.alignment = align
    p.paragraph_format.space_after = Pt(space_after)
    p.paragraph_format.line_spacing = 1.12
    if keep:
        p.paragraph_format.keep_with_next = True
    if text:
        add_inline_runs(p, text)
    return p


def add_image(doc, alt, rel_path):
    path = ROOT / 'docs' / rel_path if not rel_path.startswith('/') else Path(rel_path)
    if path.suffix.lower() == '.svg':
        p = add_paragraph(doc, f'{alt} — sơ đồ SVG được lưu tại {path.name}.', align=WD_ALIGN_PARAGRAPH.CENTER, space_after=8)
        for run in p.runs:
            run.font.italic = True
            run.font.color.rgb = RGBColor.from_string('666666')
        return
    if not path.exists():
        add_paragraph(doc, f'{alt} — không tìm thấy file ảnh: {path.name}.', align=WD_ALIGN_PARAGRAPH.CENTER)
        return
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_after = Pt(3)
    # Web screenshots are intentionally placed at near-full printable width.
    # Mobile captures stay portrait-sized so the complete device screen remains visible.
    width = Inches(7.05) if path.name.startswith('web-') else Inches(2.75)
    run = p.add_run()
    run.add_picture(str(path), width=width)
    cap = doc.add_paragraph()
    cap.alignment = WD_ALIGN_PARAGRAPH.CENTER
    cap.paragraph_format.space_after = Pt(10)
    r = cap.add_run(alt)
    set_run_font(r, size=9, italic=True, color='666666')


def parse_table(lines):
    rows = []
    for line in lines:
        if not line.strip().startswith('|'):
            continue
        cells = [c.strip() for c in line.strip().strip('|').split('|')]
        if all(re.fullmatch(r':?-{3,}:?', c) for c in cells):
            continue
        rows.append(cells)
    return rows


def add_table(doc, rows):
    if not rows:
        return
    cols = max(len(r) for r in rows)
    table = doc.add_table(rows=len(rows), cols=cols)
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    table.autofit = True
    set_table_borders(table)
    table.style = 'Table Grid'
    for ri, row in enumerate(rows):
        tr = table.rows[ri]
        set_row_cant_split(tr)
        if ri == 0:
            set_repeat_table_header(tr)
        for ci in range(cols):
            cell = tr.cells[ci]
            cell.vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.CENTER
            set_cell_margins(cell)
            set_cell_shading(cell, PLUM if ri == 0 else (PALE if ri % 2 else 'FFFFFF'))
            cell.text = ''
            p = cell.paragraphs[0]
            p.paragraph_format.space_after = Pt(1)
            p.paragraph_format.line_spacing = 1.05
            value = row[ci] if ci < len(row) else ''
            value = re.sub(r'\*\*([^*]+)\*\*', r'\1', value)
            value = value.replace('`', '')
            r = p.add_run(value)
            set_run_font(r, size=8.2, bold=(ri == 0), color=('FFFFFF' if ri == 0 else TEXT))
    # Prefer compact first and status columns while preserving readable narrative columns.
    for row in table.rows:
        if cols == 4:
            widths = [0.65, 3.05, 1.5, 1.55]
        elif cols == 3:
            widths = [1.55, 4.4, 0.8]
        elif cols == 2:
            widths = [2.1, 4.65]
        else:
            widths = [7.0 / cols] * cols
        for ci, width in enumerate(widths[:cols]):
            row.cells[ci].width = Inches(width)
    doc.add_paragraph().paragraph_format.space_after = Pt(2)


def add_code_block(doc, lines):
    p = doc.add_paragraph()
    p.paragraph_format.left_indent = Inches(0.18)
    p.paragraph_format.right_indent = Inches(0.18)
    p.paragraph_format.space_before = Pt(3)
    p.paragraph_format.space_after = Pt(7)
    p.paragraph_format.line_spacing = 1.0
    for i, line in enumerate(lines):
        r = p.add_run(line)
        set_run_font(r, name='Courier New', size=8.5, color=PLUM)
        if i != len(lines) - 1:
            r.add_break()


def add_footer(section):
    footer = section.footer
    p = footer.paragraphs[0]
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_before = Pt(2)
    r = p.add_run('Interview AI Coach  |  Báo cáo tổng hợp  |  ')
    set_run_font(r, size=8, color='777777')
    fld = OxmlElement('w:fldSimple')
    fld.set(qn('w:instr'), 'PAGE')
    p._p.append(fld)


def build():
    md = SRC.read_text(encoding='utf-8').splitlines()
    doc = Document()
    sec = doc.sections[0]
    sec.page_width = Inches(8.5)
    sec.page_height = Inches(11)
    sec.top_margin = Inches(0.68)
    sec.bottom_margin = Inches(0.58)
    sec.left_margin = Inches(0.68)
    sec.right_margin = Inches(0.68)
    add_footer(sec)

    styles = doc.styles
    normal = styles['Normal']
    normal.font.name = 'Arial'
    normal._element.get_or_add_rPr().rFonts.set(qn('w:ascii'), 'Arial')
    normal._element.get_or_add_rPr().rFonts.set(qn('w:hAnsi'), 'Arial')
    normal.font.size = Pt(10.5)
    normal.font.color.rgb = RGBColor.from_string(TEXT)

    for name, size, space_before, space_after in [
        ('Heading 1', 15, 13, 6),
        ('Heading 2', 12.5, 10, 4),
        ('Heading 3', 11, 7, 3),
    ]:
        st = styles[name]
        st.font.name = 'Arial'
        st._element.get_or_add_rPr().rFonts.set(qn('w:ascii'), 'Arial')
        st._element.get_or_add_rPr().rFonts.set(qn('w:hAnsi'), 'Arial')
        st.font.size = Pt(size)
        st.font.bold = True
        st.font.color.rgb = RGBColor.from_string('000000')
        st.paragraph_format.space_before = Pt(space_before)
        st.paragraph_format.space_after = Pt(space_after)
        st.paragraph_format.keep_with_next = True

    # Word's built-in Title style can carry a theme-colored paragraph border.
    # Remove it so the cover title stays plain black and clean.
    title_style = styles['Title']
    title_style.font.name = 'Arial'
    title_style._element.get_or_add_rPr().rFonts.set(qn('w:ascii'), 'Arial')
    title_style._element.get_or_add_rPr().rFonts.set(qn('w:hAnsi'), 'Arial')
    title_style.font.color.rgb = RGBColor.from_string('000000')
    title_ppr = title_style._element.pPr
    if title_ppr is not None:
        title_border = title_ppr.find(qn('w:pBdr'))
        if title_border is not None:
            title_ppr.remove(title_border)

    # Cover page
    logo = ROOT / 'apps/admin-web/public/brand/logo-horizontal.png'
    if logo.exists():
        p = doc.add_paragraph()
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p.paragraph_format.space_before = Pt(28)
        p.add_run().add_picture(str(logo), width=Inches(2.25))
    p = doc.add_paragraph(style='Title')
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_before = Pt(34)
    p.paragraph_format.space_after = Pt(10)
    r = p.add_run('Báo cáo tổng hợp cấu trúc tính năng UI và User Story')
    set_run_font(r, size=23, bold=True, color='000000')
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = p.add_run('Interview AI Coach')
    set_run_font(r, size=16, bold=True, color=PLUM)
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_before = Pt(20)
    r = p.add_run('Phạm vi: 02 web portal và 01 mobile app')
    set_run_font(r, size=11, color='555555')
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = p.add_run('Ngày lập: 15/09/2026')
    set_run_font(r, size=10, color='777777')
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_before = Pt(64)
    r = p.add_run('Tài liệu phục vụ tổng hợp hiện trạng, demo và kế hoạch hoàn thiện hệ thống')
    set_run_font(r, size=10, italic=True, color='777777')
    doc.add_page_break()

    # Static contents page
    h = doc.add_paragraph(style='Heading 1')
    h.add_run('Mục lục nội dung')
    for line in md:
        if line.startswith('## '):
            text = line[3:].strip()
            p = doc.add_paragraph(style='List Bullet')
            p.paragraph_format.left_indent = Inches(0.22)
            p.paragraph_format.space_after = Pt(2)
            add_inline_runs(p, text, base_size=10)
    doc.add_page_break()

    # Parse markdown body, excluding title/intro metadata because cover already carries it.
    i = 0
    started = False
    while i < len(md):
        line = md[i]
        if line.startswith('## 1.'):
            started = True
        if not started:
            i += 1
            continue
        if not line.strip():
            i += 1
            continue
        if line.strip() == '<!-- PAGEBREAK -->':
            doc.add_page_break()
            i += 1
            continue
        if line.startswith('```'):
            code = []
            i += 1
            while i < len(md) and not md[i].startswith('```'):
                code.append(md[i])
                i += 1
            add_code_block(doc, code)
            i += 1
            continue
        if line.startswith('|'):
            tbl = []
            while i < len(md) and md[i].strip().startswith('|'):
                tbl.append(md[i])
                i += 1
            add_table(doc, parse_table(tbl))
            continue
        m = re.match(r'^(#{2,4})\s+(.*)$', line)
        if m:
            level = len(m.group(1)) - 1
            p = doc.add_paragraph(style=f'Heading {level}')
            add_inline_runs(p, m.group(2), base_size={1: 13, 2: 11.5, 3: 10.8}[level])
            i += 1
            continue
        m = re.match(r'^!\[([^]]*)\]\(([^)]+)\)$', line)
        if m:
            add_image(doc, m.group(1), m.group(2))
            i += 1
            continue
        if line.startswith('> '):
            p = doc.add_paragraph()
            p.paragraph_format.left_indent = Inches(0.18)
            p.paragraph_format.space_after = Pt(7)
            add_inline_runs(p, line[2:], base_size=9.5)
            for run in p.runs:
                run.font.italic = True
                run.font.color.rgb = RGBColor.from_string('555555')
            i += 1
            continue
        if line.startswith('- '):
            p = doc.add_paragraph(style='List Bullet')
            p.paragraph_format.space_after = Pt(2)
            add_inline_runs(p, line[2:], base_size=10)
            i += 1
            continue
        if re.match(r'^\d+\.\s+', line):
            p = doc.add_paragraph(style='List Number')
            p.paragraph_format.space_after = Pt(2)
            add_inline_runs(p, re.sub(r'^\d+\.\s+', '', line), base_size=10)
            i += 1
            continue
        # Skip markdown horizontal rules if encountered.
        if re.fullmatch(r'[-*_]{3,}', line.strip()):
            i += 1
            continue
        p = doc.add_paragraph()
        p.paragraph_format.space_after = Pt(5)
        add_inline_runs(p, line)
        i += 1

    doc.core_properties.title = 'Báo cáo tổng hợp cấu trúc tính năng UI và User Story - Interview AI Coach'
    doc.core_properties.subject = 'Tổng hợp 2 web portal và 1 mobile app'
    doc.core_properties.author = 'Interview AI Coach'
    doc.save(OUT)
    print(OUT)


if __name__ == '__main__':
    build()
