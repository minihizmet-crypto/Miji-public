import json, urllib.request, urllib.parse, time

BASE = "https://prexzyapis.com/ai/"
# Metin/chat yazan model adayları (görsel endpoint'ler hariç)
text_models = [
    "ai4chat","aiapk","aiappchat","aiwriter-chat","aimelody","aiw3","askgpt5",
    "borli","ch","charart","chatbot","chatex","chatgpt","convertcode","deepquery",
    "detectbugs","explaincode","flippedchat","gemini","genigpt","mistral","msa",
    "olabiba","prompttocode","qwen","quillbot","quick","santria","unlimai",
]

def post_json(ep, payload):
    req = urllib.request.Request(BASE+ep, data=json.dumps(payload).encode(),
        headers={"Content-Type":"application/json","User-Agent":"Mozilla/5.0"})
    try:
        with urllib.request.urlopen(req, timeout=35) as r:
            return r.status, r.read().decode()
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode()[:120]
    except Exception as e:
        return 0, str(e)[:80]

def extract_text(d):
    if isinstance(d, dict) or isinstance(d, list):
        # arama anahtarları (öncelik sırası)
        for k in ("response","answer","text","message","output","content","completion"):
            v = d.get(k)
            if isinstance(v,list): v = " ".join(x for x in v if isinstance(x,str))
            if isinstance(v,str) and v.strip(): return v
        # iç içe result
        r = d.get("result")
        if r: 
            t = extract_text(r)
            if t: return t
        # ilk dict/list öğesi
        if isinstance(d, list) and d:
            return extract_text(d[0])
        for v in d.values():
            if isinstance(v,(dict,list)):
                t = extract_text(v)
                if t: return t
    return ""

results = {}
for ep in text_models:
    prompts = [{"prompt":"Türkiye'nin başkenti nedir? tek kelime"},{"message":"Türkiye'nin başkenti nedir? tek kelime"}]
    got = ""
    for payload in prompts:
        st, raw = post_json(ep, payload)
        try:
            d = json.loads(raw)
        except Exception:
            d = {}
        got = extract_text(d).strip()
        # 'error' içermesin ve non-trivial olsun
        if got and len(got) > 2 and "error" not in got.lower()[:40]:
            break
    if not got:
        got = "(boş)"
    results[ep] = got
    print(f"{ep:20} => {got[:70]}", flush=True)
    time.sleep(0.4)

print("\n=== ÇALIŞAN METİN MODELLERİ ===")
for ep, got in results.items():
    if got and got != "(boş)":
        print("  -", ep)
print("\n=== ÇALIŞMAYAN ===")
for ep, got in results.items():
    if not got or got == "(boş)":
        print("  -", ep)
