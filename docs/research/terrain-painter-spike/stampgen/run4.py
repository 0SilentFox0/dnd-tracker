import os,time,random,urllib.error,sys
import spec
from gen import gen
from run3 import h32,SHAPE,AGE,PAL
FLOAT=("The object floats directly on the flat magenta background: its walls end at their own bottom outline, the silhouette is made only of the buildings themselves; absolutely no grass, no soil, no rock plinth, no cliff, no water, no floating island and no terrain slab under or around it. Isolated sticker cut-out.")
SET={
"city":("a large walled city seen from the front-above",["round walled city with gate and spires","walled city with a keep and many red roofs","walled city with a central cathedral and towers","square walled city with corner towers","walled city with domes and a grand palace","fortified city with tall spires","walled city with a river gate","walled city with white towers and blue roofs","walled city with a gatehouse and a castle in the middle","long walled city with many small towers"]),
"town":("a medium town, a dense group of 8 to 12 separate buildings without a wall",["town with many houses and a central church","town with market square and a clock tower","town of stone buildings with a bell tower","town with a large hall and many cottages","busy town with two churches","town with timber-framed houses and a tower","port town with warehouses","town with a cathedral","town with tiled roofs and a mill","hillside town of tiled roofs"]),
"village":("a small village, a group of 4 to 6 separate small houses clustered close together",["village of five thatched cottages","village of three wooden houses with red roofs","village with a well and a few huts","hamlet of five cottages","village with a small chapel and two houses","village of round thatched huts","village with a barn and two houses","farming hamlet with a windmill and cottages","village of stone cottages with slate roofs","village with a small tower and houses"]),
}
HILL=["low rounded grassy hill, gentle slope","wide gentle green hill with a smooth dome","small round grassy mound","long low rolling green hill","golden dry grassy hill, gentle slope","green hill with a few small rocks at the base","pair of low overlapping green hills","hill with a few bushes","steeper rounded green hill, smooth dome","pale green gentle hill with a ridge line"]
HILLP=("Hand-painted fantasy map symbol, classic Inkarnate cartography style, 3/4 view from the side-front slightly above, soft painted shading lit from the top-left, thin dark outline, muted palette. ONE object: {v}. Solid smooth dome silhouette, not hollow: NO crater, NO depression, NO peak, NO lava, NO rocks piled on top, a gentle mound like a rolling hill seen from the side-front, flat colour with soft shading. Centered, about a third of the image width, isolated sticker cut-out. No text. The whole background is one flat solid pure magenta #FF00FF with no gradient.")
INKTAIL=" Each drawing is cut out along its own silhouette: no rectangle, no frame, no paper patch around it. Canopy drawn with leaf clusters, hatching and stippling, never an empty circle."
def jobs():
    base=20
    for c,n in (("hill",12),("city",8),("village",12),("town",6)):
        for k in range(n): yield "color",c,base+k
    for k in range(4): yield "ink","pine",base+k
    for k in range(2): yield "ink","mountain-snow",base+k
def prompt(s,c,k):
    r=random.Random(h32(s,c,k,"p4"));i=k-20
    if s=="color" and c=="hill":
        v=HILL[i%len(HILL)]+", "+r.choice(SHAPE+AGE+PAL); return HILLP.format(v=v)
    if s=="color":
        intro,vs=SET[c]; v=vs[(i*3+r.randrange(3))%len(vs)]
        return f"{spec.STYLE['color']}. ONE single large highly detailed map symbol of {intro}: {v}, {r.choice(SHAPE+AGE+PAL)}. Centered, filling about 40 percent of the image width. {FLOAT} No text. The whole background is one flat solid pure magenta #FF00FF with no gradient."
    import run3
    P=run3.perm("ink",c); n=3; pick=P[(i*3)%len(P):(i*3)%len(P)+3]
    its=" ".join(f"{j+1}. {v}, {r.choice(SHAPE+AGE)}." for j,v in enumerate(pick))
    intro=spec.CATS[c][2]
    return (f"THREE completely separate, individual, small-scale ink drawings of single map symbols of {intro}, one at the top left, one at the top right and one at the bottom centre, with wide empty gaps between; each only about 30 percent of the image width. {its} {spec.STYLE['ink']}.{INKTAIL} {spec.BG}")
if __name__=="__main__":
    d="../raw/r3"
    for s,c,k in jobs():
        out=f"{d}/{s}__{c}__{k}.png"
        if os.path.exists(out): continue
        seed=h32(s,c,k,"seed4");t=time.time()
        for a in range(3):
            try: gen(prompt(s,c,k),out+".tmp",1024,1024,seed=seed,steps=4); os.replace(out+".tmp",out); break
            except (urllib.error.URLError,ConnectionError,OSError) as e: print("ERR",out,e,flush=True); time.sleep(30)
        else: print("FAILED",out,flush=True);continue
        print(out,int(time.time()-t),flush=True)
