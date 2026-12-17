import sys,glob,os
from PIL import Image,ImageDraw
SP=os.path.abspath("..")
style,cat=sys.argv[1],sys.argv[2]
files=sorted(glob.glob(f"{SP}/world-proto/stamps/{style}/{cat}/*.png"))
bgc={"color":(111,138,74),"ink":(232,217,181)}[style]
cell=240;cols=5
rows=(len(files)+cols-1)//cols or 1
sh=Image.new("RGB",(cols*cell,rows*cell),bgc);d=ImageDraw.Draw(sh)
for i,f in enumerate(files):
    im=Image.open(f);sc=min((cell-24)/im.size[0],(cell-24)/im.size[1],1.0)
    im=im.resize((max(1,int(im.size[0]*sc)),max(1,int(im.size[1]*sc))),Image.LANCZOS)
    x,y=(i%cols)*cell,(i//cols)*cell
    sh.paste(im,(x+(cell-im.size[0])//2,y+(cell-im.size[1])//2+6),im)
    d.text((x+3,y+2),os.path.basename(f)[:-4],fill=(0,0,0))
os.makedirs(f"{SP}/contact",exist_ok=True);sh.save(f"{SP}/contact/r3_{style}-{cat}.png");print(len(files))
