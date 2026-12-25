"""يجمع وظائف العراق من ReliefWeb + manual_jobs.json ويكتب jobs.json"""
import json, os, datetime, urllib.request, urllib.parse

def fetch_reliefweb(appname):
    q = urllib.parse.urlencode({"appname": appname})
    body = {"filter": {"field": "country.iso3", "value": "irq"}, "limit": 200,
            "sort": ["date.created:desc"],
            "fields": {"include": ["title", "url", "source.name", "city.name", "date.created", "date.closing"]}}
    req = urllib.request.Request("https://api.reliefweb.int/v2/jobs?" + q,
                                 data=json.dumps(body).encode(), headers={"Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=60) as r:
        return parse(json.load(r))

def parse(data):
    out = []
    for item in data.get("data", []):
        f = item["fields"]; d = f.get("date", {})
        out.append({"title": f.get("title", ""), "company": ", ".join(s["name"] for s in f.get("source", [])),
                    "city": ", ".join(c["name"] for c in f.get("city", [])) or "العراق",
                    "date": d.get("created", "")[:10], "closing": d.get("closing", "")[:10],
                    "url": f.get("url", ""), "source": "ReliefWeb"})
    return out

def merge(jobs, today):
    seen, out = set(), []
    for j in sorted(jobs, key=lambda x: x.get("date", ""), reverse=True):
        url = j.get("url", "")
        if not url.startswith("https://") or url in seen: continue
        if j.get("closing") and j["closing"] < today: continue
        seen.add(url); out.append(j)
    return out

if __name__ == "__main__":
    with open("manual_jobs.json", encoding="utf-8") as fh: jobs = json.load(fh)
    appname = os.environ.get("RELIEFWEB_APPNAME")
    if appname: jobs += fetch_reliefweb(appname)   # خطأ الشبكة يوقف التشغيل ويبقى الملف القديم
    else: print("RELIEFWEB_APPNAME غير مضبوط: وظائف يدوية فقط")
    result = merge(jobs, datetime.date.today().isoformat())
    with open("jobs.json", "w", encoding="utf-8") as fh:
        json.dump({"updated": datetime.datetime.now(datetime.timezone.utc).isoformat(), "jobs": result}, fh, ensure_ascii=False, indent=1)
    print(len(result), "وظيفة")
