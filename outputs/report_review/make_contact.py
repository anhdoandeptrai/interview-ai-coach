from pathlib import Path
from PIL import Image, ImageOps, ImageDraw, ImageFont
import glob, os, statistics
root=Path(r'D:/interview-ai-coach/outputs/report_review/rendered_final')
files=sorted(root.glob('page-*.png'))
font=ImageFont.load_default()
print('pages',len(files))
ink=[]
thumb_w,thumb_h=250,330; label_h=22; pad=10; cols,rows=4,4
for i,f in enumerate(files):
 im=Image.open(f).convert('L')
 # fraction of visibly nonwhite pixels
 hist=im.histogram(); total=sum(hist); dark=sum(hist[:245]); ink.append(dark/total)
for sidx in range(0,len(files),cols*rows):
 chunk=files[sidx:sidx+cols*rows]
 canvas=Image.new('RGB',(pad+cols*(thumb_w+pad),pad+rows*(thumb_h+label_h+pad)), 'white')
 draw=ImageDraw.Draw(canvas)
 for j,f in enumerate(chunk):
  im=Image.open(f).convert('RGB')
  im.thumbnail((thumb_w,thumb_h),Image.Resampling.LANCZOS)
  col=j%cols; row=j//cols
  x=pad+col*(thumb_w+pad); y=pad+row*(thumb_h+label_h+pad)
  draw.text((x,y),f.stem,fill='black',font=font)
  canvas.paste(im,(x,y+label_h))
  draw.rectangle((x,y+label_h,x+thumb_w,y+label_h+thumb_h),outline='#999999',width=1)
 out=root.parent/f'contact-{sidx//(cols*rows)+1:02d}.png'
 canvas.save(out,optimize=True)
 print(out.name,'pages',f'{sidx+1}-{sidx+len(chunk)}')
print('low_ink_pages',[(i+1,round(v,4)) for i,v in enumerate(ink) if v<0.003])
print('ink_min_median_max',min(ink),statistics.median(ink),max(ink))
