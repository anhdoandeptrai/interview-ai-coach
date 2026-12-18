import zipfile,re
p=r'C:/Users/ADMIN/Downloads/BAO CAO DE TAI NCKH_Interview_AI_Coach_2026_Thầy Tuấn formated.docx'
with zipfile.ZipFile(p) as z: s=z.read('word/document.xml').decode('utf-8')
print('instrText',len(re.findall(r'<w:instrText',s)),'fldSimple',len(re.findall(r'<w:fldSimple',s)),'fldChar',len(re.findall(r'<w:fldChar',s)))
for pattern in ['TOC','SEQ','REF','PAGEREF','PAGE','NUMPAGES','HYPERLINK']:
 print(pattern,len(re.findall(pattern,s)))
 if pattern in ('TOC','SEQ','REF','PAGEREF','PAGE','NUMPAGES'):
  for m in list(re.finditer(r'.{0,70}'+pattern+r'.{0,90}',s))[:10]: print(m.group(0))
