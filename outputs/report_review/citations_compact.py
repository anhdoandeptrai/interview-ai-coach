import json,re,collections
x=json.load(open(r'D:/interview-ai-coach/outputs/report_review/structure.json',encoding='utf-8'))['items']
refstart=next(i for i,a in enumerate(x) if a['type']=='p' and a.get('style')=='Heading 1' and a['text'].strip()=='TÀI LIỆU THAM KHẢO')
refs=[]
for i,a in enumerate(x[refstart+1:],refstart+1):
 if a['type']=='p' and re.match(r'^\s*\[(\d+)\]',a['text']): refs.append((int(re.match(r'^\s*\[(\d+)\]',a['text']).group(1)),a['text']))
nums={n for n,_ in refs}; occurrences=collections.Counter(); first={}
for i,a in enumerate(x[:refstart]):
 s=a['text'] if a['type']=='p' else ' '.join(c for row in a['text'] for c in row)
 for m in re.finditer(r'(?<![A-Za-z])\[(\d+)\]',s):
  n=int(m.group(1))
  if n in nums:
   occurrences[n]+=1; first.setdefault(n,(i,s[max(0,m.start()-70):m.end()+70].replace('\n',' ')))
order=sorted(first,key=lambda n:first[n][0])
print('REFS',len(refs),'CITED_UNIQUE',len(order),'CITED_OCCURRENCES',sum(occurrences.values()))
print('FIRST USE ORDER',order)
print('REFERENCES BY FIRST USE')
for new,n in enumerate(order,1):
 print(f'{new:03} old[{n}] count={occurrences[n]} at {first[n][0]:04} :: {first[n][1]}')
uncited=[n for n,_ in refs if n not in first]
print('UNCITED',uncited)
print('NOT CURRENT REFERENCE NUMBERS', sorted({n for n in re.findall(r'(?<![A-Za-z])\[(\d+)\]',' '.join((a['text'] if a['type']=='p' else ' '.join(c for row in a['text'] for c in row)) for a in x[:refstart])) if int(n)>0 and int(n) not in nums}))
