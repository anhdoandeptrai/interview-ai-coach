from docx import Document
from pathlib import Path
import sys
p=Document(sys.argv[1]); out=[]; mode=''
for para in p.paragraphs:
 t=' '.join(para.text.split())
 if t=='TÓM TẮT' and para.style.name=='Heading 1': mode='ABSTRACT'
 elif t.startswith('CHƯƠNG 6.') and para.style.name=='Heading 1': mode='CH6'
 elif t.startswith('CHƯƠNG 7.') and para.style.name=='Heading 1': mode=''
 elif t.startswith('CHƯƠNG 1.') and para.style.name=='Heading 1': mode=''
 if mode and t: out.append(f'[{mode}:{para.style.name}] {t}')
Path(sys.argv[2]).write_text('\n'.join(out),encoding='utf-8')
