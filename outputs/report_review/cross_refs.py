import json,re,zipfile
x=json.load(open(r'D:/interview-ai-coach/outputs/report_review/structure.json',encoding='utf-8'))['items']
print('CROSS REFERENCES (not captions/list)')
for i,a in enumerate(x):
 if a['type']=='p' and a.get('style')!='Caption':
  t=a['text']
  if re.search(r'\b(?:Hình|Bảng)\s*(?:PL)?\d+',t): print(f'{i:04} [{a.get("style")}] {t[:500]}')
print('\nTEST TABLE ROWS:')
t=x[1230]
for i,row in enumerate(t['text']): print(i,row)
print('\nTOC FIELD INSTRUCTIONS')
with zipfile.ZipFile(r'C:/Users/ADMIN/Downloads/BAO CAO DE TAI NCKH_Interview_AI_Coach_2026_Thầy Tuấn formated.docx') as z:
 s=z.read('word/document.xml').decode('utf-8')
 for q in re.findall(r'<w:instrText[^>]*>(.*?)</w:instrText>',s):
  if 'TOC' in q or 'SEQ' in q or 'PAGEREF' not in q and 'REF' in q: print(re.sub(r'\s+',' ',q))
