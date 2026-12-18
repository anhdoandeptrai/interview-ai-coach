from docx import Document
from docx.oxml.ns import qn
import sys
p=Document(sys.argv[1]); i=0
for child in p.element.body.iterchildren():
 if child.tag==qn('w:p'):
  from docx.text.paragraph import Paragraph
  para=Paragraph(child,p); t=' '.join(para.text.split())
  if t: print('P',para.style.name,t[:180])
 elif child.tag==qn('w:tbl'):
  i+=1
  from docx.table import Table
  tb=Table(child,p); print('T',i,len(tb.rows),len(tb.columns),'HEAD',' | '.join(' '.join(c.text.split())[:80] for c in tb.rows[0].cells))
