import json, urllib.request, urllib.parse, time
BASE="https://prexzyapis.com/ai/"
probe=["qwen","quick","chatbot","chatgpt","chatex","deepquery","genigpt","aiappchat","prompttocode","flippedchat","santria","unlimai","convertcode","detectbugs","explaincode","quillbot"]
def req(url,data=None,method="GET",ct_json=False):
    h={"User-Agent":"Mozilla/5.0"}
    if ct_json: h["Content-Type"]="application/json"
    r=urllib.request.Request(url,data=data,method=method,headers=h)
    try:
        with urllib.request.urlopen(r,timeout=30) as resp: return resp.status,resp.read().decode()
    except urllib.error.HTTPError as e: return e.code,e.read().decode()[:100]
    except Exception as e: return 0,str(e)[:60]
def txt(d):
    if isinstance(d,dict):
        for k in ("response","answer","text","message","output","content"):
            v=d.get(k)
            if isinstance(v,str) and v.strip(): return v
        r=d.get("result")
        if isinstance(r,dict): return txt(r)
        for v in d.values():
            if isinstance(v,(dict,list)): 
                t=txt(v)
                if t: return t
    elif isinstance(d,list) and d: return txt(d[0])
    return ""
for ep in probe:
    got=""
    # JSON {prompt}
    st,raw=req(BASE+ep,data=json.dumps({"prompt":"Türkiye'nin başkenti?"}).encode(),method="POST",ct_json=True)
    try: got=txt(json.loads(raw)).strip()
    except: got=""
    mode="json"
    if not got or len(got)<3:
        # JSON {message}
        st,raw=req(BASE+ep,data=json.dumps({"message":"Türkiye'nin başkenti?"}).encode(),method="POST",ct_json=True)
        try: got=txt(json.loads(raw)).strip()
        except: got=""
        mode="msg"
        if not got or len(got)<3:
            # GET ?prompt=
            st,raw=req(BASE+ep+"?"+urllib.parse.urlencode({"prompt":"Türkiye'nin başkenti?"}))
            try: got=txt(json.loads(raw)).strip()
            except: got=raw.strip()[:60]
            mode="GET"
    print(f"{ep:16} [{mode}] => {got[:60]}",flush=True)
    time.sleep(0.3)
