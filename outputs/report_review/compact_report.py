import json,re,collections
x=json.load(open(r'D:/interview-ai-coach/outputs/report_review/structure.json',encoding='utf-8'))['items']
print('FRONT MATTER first 121 elements')
for i,a in enumerate(x[:121]):
 s=a['text'] if a['type']=='p' else f"TABLE {a['rows']}x{a['cols']} {a['text'][0]}"
 if s.strip(): print(f'{i:04} {a.get("style",a["type"])}: {s[:240]}')
print('\nHEADING 1 CHAPTER SPANS')
h1=[i for i,a in enumerate(x) if a['type']=='p' and a.get('style')=='Heading 1']
for n,i in enumerate(h1):
 j=h1[n+1] if n+1<len(h1) else len(x)
 seg=x[i:j]
 words=sum(len((a['text'] if a['type']=='p' else ' '.join(c for row in a['text'] for c in row)).split()) for a in seg)
 tbl=sum(a['type']=='table' for a in seg); rows=sum(a.get('rows',0) for a in seg if a['type']=='table'); imgs=sum(a.get('images',0) for a in seg if a['type']=='p')
 print(f'{i:04}-{j-1:04} {x[i]["text"]} | {words} words | {tbl} tables/{rows} rows | {imgs} paragraph images')
print('\nALL TABLE SIZES')
for i,a in enumerate(x):
 if a['type']=='table': print(f'{i:04} {a["rows"]}x{a["cols"]}: {str(a["text"][0])[:120]}')
print('\nAPPENDIX TEXT ELEMENTS 1220-end')
for i,a in enumerate(x[1220:],1220):
 if a['type']=='p': print(f'{i:04} [{a.get("style")}] {a["text"][:150]}')
 elif a['type']=='table': print(f'{i:04} [TABLE {a["rows"]}x{a["cols"]}] {str(a["text"][0])[:150]}')
