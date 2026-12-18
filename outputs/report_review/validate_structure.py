import json,re,zipfile,os
from docx import Document
p=r'D:/interview-ai-coach/outputs/report_review/fields_updated.docx'
d=Document(p); ps=d.paragraphs
print('FILE',os.path.getsize(p),'PARAGRAPHS',len(ps),'TABLES',len(d.tables),'INLINE_SHAPES',len(d.inline_shapes),'SECTIONS',len(d.sections))
print('FRONT LISTS')
active=''
for q in ps:
 t=q.text.strip()
 if t in ('DANH MỤC BẢNG','DANH MỤC HÌNH','TÓM TẮT'): active=t; print('##',t); continue
 if active and t and not t.startswith('Bảng ') and not t.startswith('Hình '):
  if active=='TÓM TẮT': break
 if active in ('DANH MỤC BẢNG','DANH MỤC HÌNH') and t: print(t)
refs=[]; figs=[]; tabs=[]; nums=[]
for q in ps:
 t=q.text.strip()
 if re.match(r'^\[(\d+)\]',t): refs.append(int(re.match(r'^\[(\d+)\]',t).group(1)))
 if q.style.name=='Caption':
  if re.match(r'^Hình \d+\.',t): figs.append(t)
  if re.match(r'^Bảng \d+\.',t): tabs.append(t)
print('REF_COUNT',len(refs),'REF_NUMBERS',refs)
print('FIG_COUNT',len(figs),'FIGS',[re.match(r'^Hình (\d+)\.',v).group(1) for v in figs])
print('TABLE_CAP_COUNT',len(tabs),'TABLES',[re.match(r'^Bảng (\d+)\.',v).group(1) for v in tabs])
print('EDIT_LOG',open(r'D:/interview-ai-coach/outputs/report_review/edit_log.json',encoding='utf-8').read())
with zipfile.ZipFile(p) as z:
 media=[n for n in z.namelist() if n.startswith('word/media/')]
 print('MEDIA',len(media),'MEDIA_BYTES',sum(z.getinfo(n).file_size for n in media))
 print('RELS',len([n for n in z.namelist() if n.endswith('.rels')]))
