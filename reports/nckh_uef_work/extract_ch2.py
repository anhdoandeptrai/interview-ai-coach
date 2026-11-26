from docx import Document
from pathlib import Path
import sys
p=Document(sys.argv[1]); out=[]; in_ch2=False
for para in p.paragraphs:
 t=' '.join(para.text.split())
 if t.startswith('CHƯƠNG 2.') and para.style.name=='Heading 1': in_ch2=True
 if t.startswith('CHƯƠNG 3.') and para.style.name=='Heading 1': in_ch2=False
 if in_ch2 and t: out.append(f'[{para.style.name}] {t}')
Path(sys.argv[2]).write_text('\n'.join(out),encoding='utf-8')
