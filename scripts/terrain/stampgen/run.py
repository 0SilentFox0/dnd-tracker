import sys,os,time,zlib,urllib.error
import spec
from spec import CATS, NEW, WM, ST, ST_HOUSES
STX={**ST,**ST_HOUSES}
NEW={**NEW,**WM,**STX}
from gen import gen
N2={"city","castle","town","mountain-range"}
FIRST=["mountain","mountain-snow","tree","pine"]
ORDER=FIRST+[c for c in CATS if c not in FIRST]
def n_of(c): return NEW[c][1] if c in NEW else 2 if c in N2 else 3
EXTRA=int(os.environ.get('EXTRA','0'))
def sheets_of(c):
    if c in WM or c in STX: return NEW[c][4]+EXTRA
    if c in NEW: return -(-14//NEW[c][1])+EXTRA
    return (6 if c in N2 else 4)+EXTRA
import random,hashlib
SHAPE=["leaning slightly to the left","leaning slightly to the right","asymmetric","wide and squat","narrow and tall","slender","bulky","irregular outline","lopsided","compact"]
AGE=["weathered and old","lush and fresh","sparse and rugged","worn","pristine","overgrown","battered","ancient","young"]
PAL=["warmer tones","cooler tones","greyer muted tones","greener tones","more saturated","paler tones","browner tones","deeper tones"]
def h32(*a): return int(hashlib.md5("|".join(map(str,a)).encode()).hexdigest()[:8],16)&0x7fffffff
def perm(style,cat):
    vs=list((NEW.get(cat) or CATS[cat])[3]); out=[]
    for r in range(8):
        v=vs[:]; random.Random(h32(style,cat,"perm",r)).shuffle(v); out+=v
    return out
def lay_of(n): return {2:"one at the left and one at the right, side by side with a wide empty gap between",3:"one at the top left, one at the top right and one at the bottom centre, with wide empty gaps between"}[n]
def mk_new_prompt(style,cat,sheet):
    kind,n,intro=NEW[cat][:3]
    pick=perm(style,cat)[sheet*n:sheet*n+n]
    rng=random.Random(h32(style,cat,sheet,"mod"))
    its=" ".join(f"{i+1}. {v}, {rng.choice(rng.choice([SHAPE,AGE]+([PAL] if style=='color' else [])))}." for i,v in enumerate(pick))
    look=spec.STYLE_TOPDOWN[style] if kind=="topdown" else spec.STYLE_WM[style] if kind=="wm" else spec.STYLE_ST[style] if kind=="st" else spec.STYLE[style]
    word={2:"TWO",3:"THREE"}[n]
    tail=" ".join(filter(None,[spec.WM_FLOAT if kind in ("wm","st") else spec.FLOAT if kind!="map" or style=="color" else "",spec.WM_NO_BASE if cat in spec.WM_NO_BASE_CATS else "",spec.INK_CUT if style=="ink" else ""]))
    detail="drawn large with simple readable shapes and moderate detail" if kind in ("wm","st") else "drawn big with rich fine detail"
    if style=="ink":
        return (f"{word} completely separate, individual ink drawings of single map symbols of {intro}, {lay_of(n)}; each is a different single object, each drawn large, about 35 percent of the image width, with fine detail. "
                f"{its} {look}. {tail} {spec.BG}")
    return (f"{look}. A sheet of {n} large{'' if kind in ('wm','st') else ', highly detailed'} separate map symbols of {intro}, {lay_of(n)}, "
            f"each object {detail} and filling about a third of the image: {its} {tail} {spec.BG}")
def mk_prompt(style,cat,sheet):
    if cat in NEW: return mk_new_prompt(style,cat,sheet)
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
def jobs(styles=("color","ink"),order=None,first_only=False):
    for s in styles:
        for c in order or ORDER:
            if s=="ink" and c in STX: continue
            if first_only: yield s,c,0; continue
            for k in range(sheets_of(c)): yield s,c,k
if __name__=="__main__":
    import argparse
    ap=argparse.ArgumentParser(description="Generate stamp sheets via Draw Things (resumable)")
    ap.add_argument("--out",default=os.path.join(os.path.dirname(os.path.abspath(__file__)),"raw"))
    ap.add_argument("--styles",default="color,ink")
    ap.add_argument("--only",default="",help="comma list of categories")
    ap.add_argument("--sheets",type=int,default=10**9,help="max sheets to generate this run")
    ap.add_argument("--set",default="old",choices=["old","new","wm","st","st-houses"],help="old = original 16 categories, new = categories added in part 5")
    ap.add_argument("--trial",action="store_true",help="only sheet 0 of each category")
    ap.add_argument("--print",action="store_true",help="print prompts instead of generating")
    a=ap.parse_args()
    os.makedirs(a.out,exist_ok=True)
    only=set(filter(None,a.only.split(",")))
    done=0
    for s,c,k in jobs(tuple(a.styles.split(",")),list(WM) if a.set=="wm" else list(ST) if a.set=="st" else list(ST_HOUSES) if a.set=="st-houses" else [c for c in NEW if c not in WM and c not in STX] if a.set=="new" else None,a.trial):
        if only and c not in only: continue
        if a.print: print(s,c,k,mk_prompt(s,c,k),"\n"); continue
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
