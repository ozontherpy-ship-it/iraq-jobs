"""يفحص manual_jobs.json بعد كل تعديل من Claude"""
import datetime, json, sys

path = json.load(sys.stdin).get("tool_input", {}).get("file_path", "")
if not path.endswith("manual_jobs.json"):
    sys.exit(0)

errors = []
try:
    with open(path, encoding="utf-8") as fh:
        jobs = json.load(fh)
    if not isinstance(jobs, list):
        raise ValueError("الملف لازم يكون مصفوفة [ ]")
    for n, job in enumerate(jobs, 1):
        if not isinstance(job, dict) or not all(isinstance(v, str) for v in job.values()):
            errors.append(f"وظيفة {n}: لازم تكون كائن وكل قيمها نصوص")
            continue
        for key in ("title", "company", "city", "date", "url", "source"):
            if not job.get(key, "").strip():
                errors.append(f"وظيفة {n}: الحقل {key} ناقص")
        if job.get("url") and not job["url"].startswith("https://"):
            errors.append(f"وظيفة {n}: الرابط لازم يبدأ بـ https://")
        for key in ("date", "closing"):
            value = job.get(key, "")
            try:
                if value and datetime.date.fromisoformat(value).isoformat() != value:
                    raise ValueError
            except ValueError:
                errors.append(f"وظيفة {n}: {key} لازم بصيغة YYYY-MM-DD")
except (OSError, ValueError) as e:
    errors.append(f"الملف غير صالح: {e}")

if errors:
    print("\n".join(errors), file=sys.stderr)
    sys.exit(2)
