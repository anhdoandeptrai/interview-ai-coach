from docx import Document
from pathlib import Path
import sys
for path in sys.argv[1:]:
 d=Document(path)
 print('FILE',path,'sections',len(d.sections),'paras',len(d.paragraphs),'tables',len(d.tables),'inline_shapes',len(d.inline_shapes))
 for i,p in enumerate(d.paragraphs):
  t=' '.join(p.text.split())
  if t and (p.style.name.startswith('Heading') or t.startswith(('Bảng ','Hình ','Biểu đồ ','[', 'TÀI LIỆU THAM KHẢO','PHỤ LỤC'))): print(f'  {p.style.name}: {t[:180]}')
 print('TABLE_SHAPES',[ (len(t.rows),len(t.columns)) for t in d.tables])
