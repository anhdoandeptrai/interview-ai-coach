from docx import Document
from pathlib import Path
import re,sys
p=sys.argv[1]; d=Document(p)
segments=[]; cur=('FRONT',[])
for para in d.paragraphs:
 t=' '.join(para.text.split())
 if para.style.name=='Heading 1' and t.startswith(('CHƯƠNG ','PHẦN ','TÓM TẮT','KẾT LUẬN','TÀI LIỆU THAM KHẢO','PHỤ LỤC')):
  segments.append(cur); cur=(t,[])
 cur[1].append(t)
segments.append(cur)
lines=[]
for name,items in segments:
 text=' '.join(items); lines.append(f'{name}\twords={len(re.findall(r"\\w+",text))}\tparas={len(items)}')
lines += ['TABLES='+str(len(d.tables)),'IMAGES='+str(len(d.inline_shapes)),'SECTIONS='+str(len(d.sections))]
for ti,tab in enumerate(d.tables): lines.append(f'TABLE {ti+1} {len(tab.rows)}x{len(tab.columns)}')
for para in d.paragraphs:
 t=' '.join(para.text.split())
 if t.startswith(('I. Văn bản','II. Sách','III. Tài liệu','[1]','[2]','[3]','[4]','[5]','[6]','[7]','[8]','[9]','[10]','[11]','[12]','[13]','[14]','[15]','[16]','[17]','[18]','[19]','[20]')): lines.append('REF '+t)
Path(sys.argv[2]).write_text('\n'.join(lines),encoding='utf-8')
