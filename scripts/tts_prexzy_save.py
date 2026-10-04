import json, urllib.request, os, time, concurrent.futures, urllib.error

VOICES = ["amy","arthur","beatrice","camila","casey","charlie","david","dylan","ella",
"emma","eric","ethan","evie","freddie","freya","grace","hannah","henry","isabella",
"isla","ivy","jackson","jacob","james","jennifer","joey","john","julie","justin",
"katrina","kevin","layla","leo","lily","marcus","matthew","max","mia","michael",
"noah","olivia","owen","paul","phoebe","quincy","sally","sam","scott","sophia",
"sophie","theo","thomas","victor","william","xena",
# TruVoice / eSpeak İngilizce set (genelde İngilizce; yine de dene)
"tts-adult-female--1-american-english-truvoice","tts-adult-male--1-american-english-truvoice",
"tts-mary","tts-mike","tts-sam","tts-bonzi",
# Dil-modeli: TÜRKÇE (asıl hedef)
"tts-tr"]

TEXT = "Merhaba! Ben Mini Yapay Zeka asistanınızım. Bugün size nasıl yardımcı olabilirim?"
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "tts_samples")
os.makedirs(OUT, exist_ok=True)

def test(voice):
    data = json.dumps({"text": TEXT}).encode()
    req = urllib.request.Request(f"https://prexzyapis.com/tts/{voice}", data=data,
        headers={"Content-Type":"application/json","User-Agent":"Mozilla/5.0"})
    try:
        with urllib.request.urlopen(req, timeout=40) as r:
            blob = r.read()
            ct = r.headers.get("Content-Type","")
        if blob and "audio" in ct:
            fn = os.path.join(OUT, f"{voice}.mp3")
            with open(fn,"wb") as f: f.write(blob)
            return (voice, "OK", len(blob))
        return (voice, "no-audio", len(blob))
    except urllib.error.HTTPError as e:
        return (voice, f"HTTP{e.code}", 0)
    except Exception as e:
        return (voice, "ERR", 0)

results = []
with concurrent.futures.ThreadPoolExecutor(max_workers=6) as ex:
    for res in ex.map(test, VOICES):
        results.append(res)
        print(f"{res[0]:40} {res[1]:9} {res[2]}", flush=True)

ok = [r for r in results if r[1]=="OK"]
print("\n=== SAVED (N="+str(len(ok))+") ===")
for v,st,sz in ok: print(f"  {v}.mp3  ({sz} bayt)")
print("\nDizin:", OUT)
