import sys,os,time
from spec import *
from gen import gen
rnd=sys.argv[1]; sheet=int(sys.argv[2]) # sheet index 0/1
cats=sys.argv[3:] or list(CATS)
os.makedirs(f"../raw/{rnd}",exist_ok=True)
for style in ("color","ink"):
  for cat in cats:
    out=f"../raw/{rnd}/{style}__{cat}__{sheet}.png"
    if os.path.exists(out): continue
    n=CATS[cat][1]
    t=time.time()
    gen(prompt(style,cat,sheet*n),out,seed=100+sheet*7+hash(cat)%50 if False else 100+sheet*1000+sum(map(ord,cat)),steps=4)
    print(out,int(time.time()-t),flush=True)
