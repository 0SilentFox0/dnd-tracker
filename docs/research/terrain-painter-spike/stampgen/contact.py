import sys,glob,os
from PIL import Image,ImageDraw
style,cat=sys.argv[1],sys.argv[2]
files=sorted(glob.glob(f"../cand/{style}/{cat}-*.webp"))
bgc={"color":(111,138,74),"ink":(232,217,181)}[style]
cell=220 if cat not in("tree","pine","pine-snow","palm","tree-dead") else 110
cols=8 if cell==110 else 6
rows=(len(files)+cols-1)//cols or 1
sh=Image.new("RGB",(cols*cell,rows*cell),bgc);d=ImageDraw.Draw(sh)
for i,f in enumerate(files):
    im=Image.open(f);sc=min((cell-24)/im.size[0],(cell-24)/im.size[1],3 if cell==110 else 1.5)
    im=im.resize((int(im.size[0]*sc),int(im.size[1]*sc)),Image.LANCZOS)
    x,y=(i%cols)*cell,(i//cols)*cell
    sh.paste(im,(x+(cell-im.size[0])//2,y+(cell-im.size[1])//2+6),im)
    d.text((x+3,y+2),os.path.basename(f)[len(cat)+1:-5],fill=(0,0,0))
os.makedirs("../contact",exist_ok=True);sh.save(f"../contact/{style}-{cat}.png");print(len(files))
