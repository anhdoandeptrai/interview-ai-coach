import json,re
x=json.load(open(r'D:/interview-ai-coach/outputs/report_review/structure.json',encoding='utf-8'))['items']
for i,a in enumerate(x):
 if a['type']=='p' and a.get('style')=='Caption' and re.match(r'Hình \d+\.',a['text']):
  n=int(re.match(r'Hình (\d+)\.',a['text']).group(1))
  if 45<i<700:
   prev=[]
   for j in range(max(0,i-3),i):
    q=x[j]; text=q['text'].strip() if q['type']=='p' else 'TABLE'
    if q.get('images') or text: prev.append(f'{j}:{text[:90]} [img={q.get("images",0)}]')
   nxt=[]
   for j in range(i+1,min(len(x),i+3)):
    q=x[j]; text=q['text'].strip() if q['type']=='p' else 'TABLE'
    if q.get('images') or text: nxt.append(f'{j}:{text[:90]} [img={q.get("images",0)}]')
   print(f'CAP {i} H{n} {a["text"][:80]}\n  PREV '+' | '.join(prev)+'\n  NEXT '+' | '.join(nxt))
print('\nCHAPTER 5 DATA SECTION')
for i in range(817,859):
 a=x[i]
 if a['type']=='p' and a['text'].strip(): print(i,a.get('style'),a['text'][:350])
 elif a['type']=='table': print(i,'TABLE',a['rows'],a['cols'],str(a['text'][0])[:150])
print('\nCHAPTER 6/7/8 SUBSECTION WORD COUNTS')
for i,a in enumerate(x):
 if a['type']=='p' and a.get('style','').startswith('Heading'):
  title=a['text'].strip()
  if re.match(r'^(6\.|7\.|8\.)',title):
   j=i+1
   while j<len(x) and not (x[j]['type']=='p' and x[j].get('style','').startswith('Heading')): j+=1
   seg=x[i:j]
   words=sum(len((v['text'] if v['type']=='p' else ' '.join(c for row in v['text'] for c in row)).split()) for v in seg)
   print(i,title,'words=',words)
