import json,subprocess,sys
# usage: stage_keys.py file prefix1 prefix2 ...  (dotted prefixes owned by us; everything else reverts to HEAD)
f=sys.argv[1]; ours=[p.split('.') for p in sys.argv[2:]]
W=json.load(open(f))
H=json.loads(subprocess.check_output(['git','show','HEAD:'+f]))
raw=open(f).read()
import re; indent=len(re.match(r'\{\n( +)',raw).group(1))
def owned(path): return any(path[:len(p)]==p for p in ours)
def merge(w,h,path):
    if owned(path): return w
    if isinstance(w,dict) and isinstance(h,dict):
        out={}
        for k,v in w.items():
            if k in h: out[k]=merge(v,h[k],path+[k])
            elif owned(path+[k]): out[k]=v
        for k,v in h.items():
            if k not in w and not owned(path+[k]): out[k]=v
        return out
    return h
S=merge(W,H,[])
txt=json.dumps(S,ensure_ascii=False,indent=indent)+('\n' if raw.endswith('\n') else '')
sha=subprocess.run(['git','hash-object','-w','--stdin'],input=txt.encode(),capture_output=True).stdout.decode().strip()
subprocess.check_call(['git','update-index','--cacheinfo','100644,%s,%s'%(sha,f)])
print(f, 'staged')
