import json,urllib.request,base64,time,sys
API="http://127.0.0.1:7860/sdapi/v1/txt2img"
def gen(prompt,out,w=1024,h=1024,steps=4,seed=1):
    b=json.dumps(dict(prompt=prompt,negative_prompt="text, letters, watermark, border, frame, magenta objects, ground, grass plate, shadow plate",width=w,height=h,steps=steps,seed=seed,batch_size=1)).encode()
    r=json.loads(urllib.request.urlopen(urllib.request.Request(API,b,{'Content-Type':'application/json'}),timeout=1200).read())
    i=r['images'][0].split(',',1)[-1]
    open(out,'wb').write(base64.b64decode(i))
if __name__=="__main__":
    t=time.time()
    gen("A sheet of 6 separate hand-painted fantasy map icons of mountains, arranged on a 3x2 grid with wide gaps between them: rocky grey peak, snow-capped peak, small mountain range of three peaks, rocky crag, tall jagged peak, rounded mountain. Classic fantasy map symbol 3/4 view, soft shading lit from top-left, thin dark outline, rich muted palette, same scale, no ground, no text. Flat solid pure magenta #FF00FF background everywhere.","../sheet_t.png",steps=4,seed=3)
    print(time.time()-t)
