from PIL import Image, ImageDraw, ImageFont
from pathlib import Path
import sys,math
for folder,name,cols,thumb in [(Path('D:/Downloads/mobile uef'),'mobile',4,(170,300)),(Path('D:/web-interview'),'web',4,(230,160))]:
 files=sorted([p for p in folder.iterdir() if p.suffix.lower() in {'.png','.jpg','.jpeg'}])
 rows=4; per=cols*rows
 for batch in range(math.ceil(len(files)/per)):
  items=files[batch*per:(batch+1)*per]; tilew, tileh=thumb[0],thumb[1]+36
  canvas=Image.new('RGB',(cols*tilew,rows*tileh),'white'); draw=ImageDraw.Draw(canvas)
  for i,p in enumerate(items):
   try:
    im=Image.open(p).convert('RGB'); im.thumbnail(thumb)
    x=(i%cols)*tilew+(tilew-im.width)//2; y=(i//cols)*tileh
    canvas.paste(im,(x,y)); draw.text(((i%cols)*tilew+3,y+thumb[1]+2),p.name[:32],fill='black')
   except Exception: pass
  dest=Path('D:/interview-ai-coach/reports/nckh_uef_work')/f'{name}-contact-{batch+1}.jpg'; canvas.save(dest,quality=88)
  print(dest, len(items), [x.name for x in items])
