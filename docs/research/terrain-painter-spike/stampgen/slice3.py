import sys,os,glob,json,numpy as np
from PIL import Image
import slice as S
SP=os.path.abspath("..")
ST=f"{SP}/world-proto/stamps"
STATE=f"{ST}/state.json"
def dhash(img):
    a=np.asarray(img.convert("RGBA")).astype(np.float32)
    l=(a[...,0]*.299+a[...,1]*.587+a[...,2]*.114)*(a[...,3]/255)+0.0
    g=Image.fromarray(np.clip(l,0,255).astype(np.uint8)).resize((17,16),Image.LANCZOS)
    g=np.asarray(g).astype(int);return (g[:,1:]>g[:,:-1]).flatten()
def process(path,style,cat,start,hashes):
    im=Image.open(path);a,al,bg=S.key(im);h,w=al.shape
    spill=np.maximum(np.minimum(a[...,0],a[...,2])-a[...,1],0)
    near=S.dilate(al<0.99,3)
    k=near&(spill>0)
    a2=a.copy()
    # pull magenta fringe toward green-channel luminance
    a2[...,0]=np.where(k,np.minimum(a[...,0],a[...,1]+8),a[...,0])
    a2[...,2]=np.where(k,np.minimum(a[...,2],a[...,1]+8),a[...,2])
    sm=(al>0)&(al<1)
    for c in range(3):
        a2[...,c]=np.where(sm,np.clip((a2[...,c]-bg[c]*(1-al))/np.maximum(al,0.2),0,255),a2[...,c])
    if style=="ink": a2=S.sepia(a2)
    rgba=np.dstack([np.clip(a2,0,255),al*255]).astype(np.uint8)
    s=4
    sm_mask=(al>0.5)[:h//s*s,:w//s*s].reshape(h//s,s,w//s,s).any((1,3))
    lab,boxes=S.label(S.dilate(sm_mask,2))
    big=max([b[5] for b in boxes],default=0)
    boxes=sorted(boxes,key=lambda b:(round(b[2]/(h/s/3)),b[1]))
    res=[];rej=[];d=f"{ST}/{style}/{cat}";os.makedirs(d,exist_ok=True)
    for (n,x0,y0,x1,y1,c) in boxes:
        if c<big*0.25: rej.append("fragment");continue
        if x0<=1 or y0<=1 or x1>=w//s-2 or y1>=h//s-2: rej.append("edge");continue
        reg=np.kron(lab==n,np.ones((s,s),bool))
        full=np.zeros((h,w),bool);full[:reg.shape[0],:reg.shape[1]]=reg
        r=rgba.copy();r[...,3]=np.where(full,r[...,3],0)
        ys,xs=np.where(r[...,3]>20)
        if len(xs)==0: continue
        cr=Image.fromarray(r[ys.min():ys.max()+1,xs.min():xs.max()+1]).convert("RGBa")
        m=2*S.SIZE[cat];sc=m/max(cr.size)
        if sc<1: cr=cr.resize((max(1,round(cr.size[0]*sc)),max(1,round(cr.size[1]*sc))),Image.LANCZOS)
        cr=cr.convert("RGBA")
        hh=dhash(cr)
        if any((hh!=o).sum()<26 for o in hashes): rej.append("duplicate");continue
        hashes.append(hh)
        f=f"{d}/{start+len(res):02d}.png";cr.save(f);res.append(f)
    return res,rej
if __name__=="__main__":
    st=json.load(open(STATE)) if os.path.exists(STATE) else {}
    H={}
    for k,v in st.items():
        sty,c,_=k[:-4].split("__")
        for f in v["files"]: H.setdefault((sty,c),[]).append(dhash(Image.open(f)))
    for p in sorted(glob.glob(f"{SP}/raw/r3/*.png")):
        b=os.path.basename(p)
        if b in st: continue
        if time_ok:=(os.path.getmtime(p)>0):
            style,cat,sh=b[:-4].split("__")
            cnt=sum(len(v["files"]) for k,v in st.items() if k.startswith(f"{style}__{cat}__"))
            r,rej=process(p,style,cat,cnt,H.setdefault((style,cat),[]))
            st[b]={"files":r,"rej":rej};print(b,len(r),rej,flush=True)
            os.makedirs(ST,exist_ok=True);json.dump(st,open(STATE,"w"))
    man={}
    for v in st.values():
        for f in v["files"]:
            rel=os.path.relpath(f,os.path.dirname(ST));parts=rel.split("/")
            man.setdefault(parts[1],{}).setdefault(parts[2],[]).append(rel)
    for s in man:
        for c in man[s]: man[s][c].sort()
    json.dump(man,open(f"{ST}/manifest.json","w"),indent=1)
