from pathlib import Path
p=Path(r'D:/interview-ai-coach/outputs/report_review/edit_report.py')
s=p.read_text(encoding='utf-8')
a=s.index("log.append(f'Figure image paragraphs=")
b=s.index('# 8) Shorten the test appendix',a)
replacement=r'''body_arr=blocks(); used_images=set(); figure_pairs=[]
for cap in cap_paras:
    ci=body_arr.index(cap)
    candidates=[img for img in image_paras if img not in used_images and body_arr.index(img)<ci]
    if not candidates: raise RuntimeError('No preceding image paragraph for caption '+norm(ptext(cap)))
    img=candidates[-1]; used_images.add(img)
    note=None
    if ci+1<len(body_arr) and body_arr[ci+1].tag==P and norm(ptext(body_arr[ci+1])).startswith('Nguồn:'):
        note=body_arr[ci+1]
    figure_pairs.append((img,cap,note))
log.append(f'Figure image paragraphs={len(image_paras)}, caption paragraphs={len(cap_paras)}, unpaired front images={len(image_paras)-len(used_images)}')
for img,cap,note in figure_pairs:
    txt=norm(ptext(cap))
    m=re.match(r'^Hình\s+(\d+)\.',txt)
    w=re.match(r'^Hình\s+W(\d+)\.',txt)
    v=re.match(r'^Hình\s+V(\d+)\.',txt)
    keep=True
    if m: keep=int(m.group(1)) in keep_figures
    elif w: keep=int(w.group(1)) in keep_web
    elif v: keep=int(v.group(1)) in keep_video
    if not keep:
        if img.getparent() is body: body.remove(img)
        if cap.getparent() is body: body.remove(cap)
        if note is not None and note.getparent() is body: body.remove(note)
    elif w:
        replace_para_text(cap,re.sub(r'^Hình\s+W','Ảnh W',txt,count=1))
    elif v:
        replace_para_text(cap,re.sub(r'^Hình\s+V','Khung video V',txt,count=1))

'''
p.write_text(s[:a]+replacement+s[b:],encoding='utf-8')
print('patched',p)
