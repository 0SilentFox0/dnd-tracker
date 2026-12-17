import base64
import json
import urllib.request

API = "http://127.0.0.1:7860/sdapi/v1/txt2img"
NEGATIVE = "text, letters, watermark, border, frame, magenta objects, ground, grass plate, shadow plate"


def gen(prompt, out, w=1024, h=1024, steps=4, seed=1):
    body = json.dumps(dict(prompt=prompt, negative_prompt=NEGATIVE, width=w, height=h, steps=steps, seed=seed, batch_size=1)).encode()
    req = urllib.request.Request(API, body, {"Content-Type": "application/json"})
    r = json.loads(urllib.request.urlopen(req, timeout=1200).read())
    with open(out, "wb") as f:
        f.write(base64.b64decode(r["images"][0].split(",", 1)[-1]))
