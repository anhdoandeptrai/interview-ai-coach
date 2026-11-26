from docx import Document
from pathlib import Path
import re,sys
for path in sys.argv[1:]:
 d=Document(path); print('\nFILE',path)
 for s in d.sections: print('PAGE',round(s.page_width.inches,2),round(s.page_height.inches,2),'MARGINS',*[round(getattr(s,k).inches,2) for k in ('left_margin','right_margin','top_margin','bottom_margin')])
 for sn in ['Normal','Title','Heading 1','Heading 2','Heading 3','Caption']:
  try:
   st=d.styles[sn]; f=st.font; pf=st.paragraph_format
   print('STYLE',sn,'font=',f.name,'size=',f.size.pt if f.size else None,'bold=',f.bold,'color=',str(f.color.rgb) if f.color and f.color.type else None,'line=',pf.line_spacing,'before=',pf.space_before.pt if pf.space_before else None,'after=',pf.space_after.pt if pf.space_after else None)
  except: pass
 seg=[]; name='FRONT'; text=[]
 for p in d.paragraphs:
  t=' '.join(p.text.split())
  if p.style.name=='Heading 1' and t.startswith(('CHƯƠNG ','PHẦN ','TÓM TẮT','KẾT LUẬN','TÀI LIỆU THAM KHẢO','PHỤ LỤC')):
   if text: seg.append((name,' '.join(text)))
   name=t; text=[]
  if t: text.append(t)
 if text: seg.append((name,' '.join(text)))
 for name,body in seg: print('SECTION',name,'tokens',len(body.split()),'chars',len(body))
 print('TABLES',[(len(t.rows),len(t.columns)) for t in d.tables],'IMAGES',len(d.inline_shapes))
