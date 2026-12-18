import json
x=json.load(open(r'D:/interview-ai-coach/outputs/report_review/structure.json',encoding='utf-8'))['items']
for start,end in [(956,979),(1004,1041),(1074,1088)]:
 print(f'\n### ITEMS {start}-{end}')
 for i in range(start,end):
  a=x[i]
  if a['type']=='p' and a['text'].strip(): print(f'{i:04} [{a.get("style")}] {a["text"]}')
  elif a['type']=='table': print(f'{i:04} TABLE {a["rows"]}x{a["cols"]}')
