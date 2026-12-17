import json,urllib.request,base64,time
t=time.time()
b=json.dumps(dict(prompt="Hand-painted fantasy map icon of a rocky mountain peak, 3/4 view, soft shading lit from top-left, thin dark outline, muted palette, single object centered, on a flat solid pure magenta #FF00FF background, no text",width=512,height=512,steps=8,seed=5,batch_size=1)).encode()
r=json.loads(urllib.request.urlopen(urllib.request.Request("http://127.0.0.1:7860/sdapi/v1/txt2img",b,{'Content-Type':'application/json'}),timeout=600).read())
i=r['images'][0];i=i.split(',',1)[-1]
open('t.png','wb').write(base64.b64decode(i));print(time.time()-t)
