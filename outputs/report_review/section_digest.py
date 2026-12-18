import json,re
x=json.load(open(r'D:/interview-ai-coach/outputs/report_review/structure.json',encoding='utf-8'))['items']
for i,a in enumerate(x):
 if a['type']=='p' and a.get('style','').startswith('Heading'):
  title=a['text'].strip()
  if any(title.startswith(q) for q in ('3.','4.9.4','5.7','6.8','6.9','6.10','7.','8.')) or title.startswith('CÔNG NGHỆ SỬ DỤNG'):
   print(f'\n### {i} {title}')
   j=i+1
   while j<len(x) and not (x[j]['type']=='p' and x[j].get('style','').startswith('Heading')):
    z=x[j]
    if z['type']=='p' and z['text'].strip(): print('P:',z['text'][:500])
    elif z['type']=='table':
     print(f'TABLE {z["rows"]}x{z["cols"]}: {z["text"][0]}')
     if z['rows']<=10:
      for row in z['text'][1:]: print(' ',str(row)[:250])
    j+=1
