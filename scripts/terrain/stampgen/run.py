import sys,os,time,zlib,urllib.error
import spec
from spec import CATS
from gen import gen
N2={"city","castle","town","mountain-range"}
FIRST=["mountain","mountain-snow","tree","pine"]
ORDER=FIRST+[c for c in CATS if c not in FIRST]
def n_of(c): return 2 if c in N2 else 3
EXTRA=int(os.environ.get('EXTRA','0'))
def sheets_of(c): return (6 if c in N2 else 4)+EXTRA
import random,hashlib
SHAPE=["leaning slightly to the left","leaning slightly to the right","asymmetric","wide and squat","narrow and tall","slender","bulky","irregular outline","lopsided","compact"]
AGE=["weathered and old","lush and fresh","sparse and rugged","worn","pristine","overgrown","battered","ancient","young"]
PAL=["warmer tones","cooler tones","greyer muted tones","greener tones","more saturated","paler tones","browner tones","deeper tones"]
def h32(*a): return int(hashlib.md5("|".join(map(str,a)).encode()).hexdigest()[:8],16)&0x7fffffff
def perm(style,cat):
    vs=list(CATS[cat][3]); out=[]
    for r in range(8):
        v=vs[:]; random.Random(h32(style,cat,"perm",r)).shuffle(v); out+=v
    return out
def mk_prompt(style,cat,sheet):
    g,_,intro,vs=CATS[cat]; n=n_of(cat)
    P=perm(style,cat); pick=P[sheet*n:sheet*n+n]
    rng=random.Random(h32(style,cat,sheet,"mod"))
    its=[]
    for i,v in enumerate(pick):
        pool=rng.choice([SHAPE,AGE]+([PAL] if style=="color" else []))
        its.append(f"{i+1}. {v}, {rng.choice(pool)}.")
    if style=="ink":
        lay={2:"one at the left and one at the right, side by side with a wide empty gap between",3:"one at the top left, one at the top right and one at the bottom centre, with wide empty gaps between"}[n]
        word={2:"TWO",3:"THREE"}[n]
        return (f"{word} completely separate, individual, small-scale ink drawings of single map symbols of {intro}, {lay}; each is a different single object, never a long range or continuous ridge, each only about 30 percent of the image width. "
                f"{' '.join(its)} {spec.STYLE[style]}. {spec.BG}")
    return (f"{spec.STYLE[style]}. A sheet of {n} large, highly detailed separate map symbols of {intro}, "
            f"each object drawn big with rich fine detail and filling about a third of the image, arranged in reading order: {' '.join(its)} {spec.BG}")
def jobs(styles=("color","ink")):
    for s in styles:
        for c in ORDER:
            for k in range(sheets_of(c)): yield s,c,k
if __name__=="__main__":
    import argparse
    ap=argparse.ArgumentParser(description="Generate stamp sheets via Draw Things (resumable)")
    ap.add_argument("--out",default=os.path.join(os.path.dirname(os.path.abspath(__file__)),"raw"))
    ap.add_argument("--styles",default="color,ink")
    ap.add_argument("--only",default="",help="comma list of categories")
    ap.add_argument("--sheets",type=int,default=10**9,help="max sheets to generate this run")
    a=ap.parse_args()
    os.makedirs(a.out,exist_ok=True)
    only=set(filter(None,a.only.split(",")))
    done=0
    for s,c,k in jobs(tuple(a.styles.split(","))):
        if only and c not in only: continue
        out=f"{a.out}/{s}__{c}__{k}.png"
        if os.path.exists(out): continue
        seed=h32(s,c,k,*perm(s,c)[k*n_of(c):k*n_of(c)+n_of(c)])
        t=time.time()
        for _ in range(3):
            try: gen(mk_prompt(s,c,k),out+".tmp",w=1024,h=1024,seed=seed,steps=4); os.replace(out+".tmp",out); break
            except (urllib.error.URLError,ConnectionError,OSError) as e:
                print("ERR",out,e,flush=True); time.sleep(30)
        else:
            print("FAILED",out,flush=True); continue
        print(out,int(time.time()-t),flush=True)
        done+=1
        if done>=a.sheets: break
