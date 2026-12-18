import json,re,sys
p=r'D:/interview-ai-coach/outputs/report_review/structure.json'; d=json.load(open(p,encoding='utf-8')); x=d['items']
print('CAPTION-LIKE PARAGRAPHS')
for i,a in enumerate(x):
 if a['type']=='p' and a.get('style')=='Caption': print(f"{i:04} {a['text']}")
print('\nHEADING OUTLINE')
for i,a in enumerate(x):
 if a['type']=='p' and a.get('style','').startswith('Heading'):
  print(f"{i:04} [{a['style']}] {a['text']}")
print('\nTABLES')
for i,a in enumerate(x):
 if a['type']=='table': print(f"{i:04} {a['rows']}x{a['cols']} | {str(a['text'][0])[:220]}")
print('\nBIBLIOGRAPHY RANGE / COUNTS')
refstart=next((i for i,a in enumerate(x) if a['type']=='p' and 'TÀI LIỆU THAM KHẢO' in a['text'].upper()),None)
print('refstart',refstart)
refs=[]
for i,a in enumerate(x[refstart+1:],refstart+1):
 if a['type']=='p' and re.match(r'^\s*\[(\d+)\]',a['text']): refs.append((i,int(re.match(r'^\s*\[(\d+)\]',a['text']).group(1)),a['text']))
print('refs',len(refs),'range',refs[0][1] if refs else None,refs[-1][1] if refs else None)
print('\nBODY CITATIONS by occurrence')
occ=[]
for i,a in enumerate(x[:refstart]):
 s=a['text'] if a['type']=='p' else ' '.join(str(c) for row in a['text'] for c in row)
 for m in re.finditer(r'\[(\d+(?:\s*[,;–-]\s*\d+)*)\]',s):
  nums=[int(q) for q in re.findall(r'\d+',m.group(1))]
  occ.append((i,nums,s[max(0,m.start()-100):m.end()+100]))
seen=[]
for i,ns,ctx in occ:
 for n in ns:
  if n not in seen: seen.append(n)
print('citation occurrences',len(occ),'unique',len(seen),'first-use order',seen)
print('UNCITED', [n for _,n,_ in refs if n not in seen])
print('\nCITATION TEXT')
for i,ns,ctx in occ: print(f"{i:04} {ns} :: {ctx.replace(chr(10),' ')[:300]}")
