import json, re, zipfile, os
from docx import Document
from docx.oxml.text.paragraph import CT_P
from docx.oxml.table import CT_Tbl
from docx.text.paragraph import Paragraph
from docx.table import Table
src = r'C:/Users/ADMIN/Downloads/BAO CAO DE TAI NCKH_Interview_AI_Coach_2026_Thầy Tuấn formated.docx'
doc=Document(src)
body=doc.element.body
items=[]
for el in body.iterchildren():
    if isinstance(el, CT_P):
        p=Paragraph(el, doc)
        text=p.text
        if text.strip() or p._p.xpath('.//w:drawing') or p._p.xpath('.//w:pict'):
            items.append({'type':'p','style':p.style.name if p.style else '', 'text':text, 'runs':len(p.runs), 'images':len(p._p.xpath('.//w:drawing|.//w:pict'))})
    elif isinstance(el, CT_Tbl):
        t=Table(el,doc)
        rows=[]
        for row in t.rows:
            rows.append([c.text for c in row.cells])
        items.append({'type':'table','rows':len(rows),'cols':max((len(x) for x in rows),default=0),'text':rows})
report={
 'paragraphs':sum(i['type']=='p' for i in items), 'tables':sum(i['type']=='table' for i in items),
 'inline_shapes':len(doc.inline_shapes), 'sections':len(doc.sections), 'items':items,
 'styles':sorted({i.get('style','') for i in items if i['type']=='p'}),
}
with open(r'D:/interview-ai-coach/outputs/report_review/structure.json','w',encoding='utf-8') as f: json.dump(report,f,ensure_ascii=False,indent=2)
with zipfile.ZipFile(src) as z:
 media=[n for n in z.namelist() if n.startswith('word/media/')]
 print('media files',len(media),'bytes',sum(z.getinfo(n).file_size for n in media))
print('paragraphs',report['paragraphs'],'tables',report['tables'],'inline_shapes',report['inline_shapes'],'sections',report['sections'])
for ix,item in enumerate(items):
 if item['type']=='p':
  t=item['text'].strip()
  if item['style'].lower().startswith('heading') or re.match(r'(?i)^(hình|bảng|figure|table)\s*[\d.]+',t) or re.match(r'^\[\d+\]',t):
   print(f"{ix:04d} [{item['style']}] {t[:300]}")
 elif item['type']=='table' and (item['rows']>=10 or item['cols']>=8):
  print(f"{ix:04d} [TABLE {item['rows']}x{item['cols']}] {str(item['text'][0])[:180]}")
