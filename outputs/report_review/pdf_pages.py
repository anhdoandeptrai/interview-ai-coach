import re, json
from pypdf import PdfReader
pdf=PdfReader(r'D:/interview-ai-coach/outputs/report_review/original.pdf')
print('PAGES',len(pdf.pages))
for i,p in enumerate(pdf.pages):
 t=p.extract_text() or ''
 one=' '.join(t.split())
 if i<20 or i>=180:
  print(f'{i+1:03} {one[:220]}')
print('KEY PAGES')
for i,p in enumerate(pdf.pages):
 t=p.extract_text() or ''
 if any(s in t.upper() for s in ['TÀI LIỆU THAM KHẢO','PHỤ LỤC. DANH SÁCH CA KIỂM THỬ','PHỤ LỤC HÌNH ẢNH','HÌNH W1','HÌNH V4']):
  print(i+1,' '.join(t.split())[:350])
