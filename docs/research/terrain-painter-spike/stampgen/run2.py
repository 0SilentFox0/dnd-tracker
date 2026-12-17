import sys,os,time,glob
import spec
from spec import *
from gen import gen
TREES={"tree","pine","pine-snow","palm","tree-dead"}
for c in TREES:
    g,n,i,v=spec.CATS[c]; spec.CATS[c]=(g,12,i,v)
sheet=int(sys.argv[1]); cats=sys.argv[2:] or list(CATS)
os.makedirs("../raw/r2",exist_ok=True)
for cat in cats:
  for style in ("color","ink"):
    if cat in TREES and sheet>0: continue
    # existing 1024 r1 sheet counts as sheet 0 for the old-prompt-valid ones
    if sheet==0 and glob.glob(f"../raw/r1/{style}__{cat}__0.png") and cat in ("mountain","tree","mountain-snow"): continue
    out=f"../raw/r2/{style}__{cat}__{sheet}.png"
    if os.path.exists(out): continue
    n=spec.CATS[cat][1]; t=time.time()
    gen(spec.prompt(style,cat,sheet*n+(6 if cat in("mountain","mountain-snow") and sheet==0 else 0)),out,w=768,h=768,seed=500+sheet*1000+sum(map(ord,cat)),steps=4)
    print(out,int(time.time()-t),flush=True)
