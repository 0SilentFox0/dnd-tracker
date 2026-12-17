import sys,os,glob,numpy as np
from PIL import Image
from collections import deque
SIZE={"mountain":160,"mountain-snow":160,"mountain-range":192,"volcano":160,"hill":144,"tree":64,"pine":64,"pine-snow":64,"palm":64,"tree-dead":64,"village":112,"town":128,"city":128,"castle":112,"tower":96,"ruins":112}
def key(im):
    a=np.asarray(im.convert("RGB")).astype(np.float32)
    h,w,_=a.shape
    cs=np.array([a[:20,:20],a[:20,-20:],a[-20:,:20],a[-20:,-20:]]).reshape(-1,3)
    bg=np.median(cs,0)
    d=np.sqrt(((a-bg)**2).sum(2))
    al=np.clip((d-55)/60,0,1)
    return a,al,bg
def label(mask):
    h,w=mask.shape
    lab=np.zeros((h,w),int);n=0;boxes=[]
    for y in range(h):
        for x in range(w):
            if mask[y,x] and not lab[y,x]:
                n+=1;q=deque([(y,x)]);lab[y,x]=n;x0=x1=x;y0=y1=y;c=0
                while q:
                    cy,cx=q.popleft();c+=1
                    x0=min(x0,cx);x1=max(x1,cx);y0=min(y0,cy);y1=max(y1,cy)
                    for dy in(-1,0,1):
                        for dx in(-1,0,1):
                            ny,nx=cy+dy,cx+dx
                            if 0<=ny<h and 0<=nx<w and mask[ny,nx] and not lab[ny,nx]:
                                lab[ny,nx]=n;q.append((ny,nx))
                boxes.append((n,x0,y0,x1,y1,c))
    return lab,boxes
def dilate(m,k):
    o=m.copy()
    for dy in range(-k,k+1):
        for dx in range(-k,k+1):
            o|=np.roll(np.roll(m,dy,0),dx,1)
    return o
def sepia(a):
    lum=a[...,0]*.299+a[...,1]*.587+a[...,2]*.114
    t=np.clip((lum-70)/(205-70),0,1)[...,None]
    dark=np.array([52,36,22],np.float32);cream=np.array([244,235,212],np.float32)
    return dark*(1-t)+cream*t
def process(path,cat,outdir,tag,ink=False):
    im=Image.open(path);a,al,bg=key(im);h,w=al.shape
    # despill: magenta-ish pixels near edges
    spill=np.maximum(np.minimum(a[...,0],a[...,2])-a[...,1],0)
    near=dilate(al<0.99,2)
    a2=a.copy()
    k=near&(spill>0)
    a2[...,0]=np.where(k,a[...,0]-spill,a[...,0]);a2[...,2]=np.where(k,a[...,2]-spill,a[...,2])
    # un-premultiply blend toward bg removal for semi pixels
    sm=(al>0)&(al<1)
    for c in range(3):
        a2[...,c]=np.where(sm,np.clip((a2[...,c]-bg[c]*(1-al))/np.maximum(al,0.2),0,255),a2[...,c])
    if ink: a2=sepia(a2)
    rgba=np.dstack([np.clip(a2,0,255),al*255]).astype(np.uint8)
    s=4
    sm_mask=(al>0.5)[:h//s*s,:w//s*s].reshape(h//s,s,w//s,s).any((1,3))
    lab,boxes=label(dilate(sm_mask,3))
    areas=[b[5] for b in boxes]
    med=np.median(areas) if areas else 0
    res=[]
    os.makedirs(outdir,exist_ok=True)
    boxes=sorted(boxes,key=lambda b:(round(b[2]/ (h/s/4)),b[1]))
    for i,(n,x0,y0,x1,y1,c) in enumerate(boxes):
        if c<med*0.25: continue
        if x0==0 or y0==0 or x1>=w//s-1 or y1>=h//s-1: continue
        reg=np.kron(lab==n,np.ones((s,s),bool))
        full=np.zeros((h,w),bool);full[:reg.shape[0],:reg.shape[1]]=reg
        r=rgba.copy();r[...,3]=np.where(full,r[...,3],0)
        ys,xs=np.where(r[...,3]>20)
        if len(xs)==0: continue
        cr=Image.fromarray(r[ys.min():ys.max()+1,xs.min():xs.max()+1]).convert("RGBa")
        m=SIZE[cat];sc=m/max(cr.size)
        cr=cr.resize((max(1,round(cr.size[0]*sc)),max(1,round(cr.size[1]*sc))),Image.LANCZOS).convert("RGBA")
        f=f"{outdir}/{cat}-{tag}-{i:02d}.webp";cr.save(f,quality=92,method=6);res.append(f)
    return res
if __name__=="__main__":
    rnd=sys.argv[1]
    for p in sorted(glob.glob(f"../raw/{rnd}/*.png")):
        style,cat,sh=os.path.basename(p)[:-4].split("__")
        out=f"../cand/{style}";dst=f"{out}/{cat}-{rnd}{sh}-"
        if glob.glob(dst+"*"): continue
        r=process(p,cat,out,f"{rnd}{sh}",style=='ink');print(p,len(r),flush=True)
