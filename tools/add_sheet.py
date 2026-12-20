#!/usr/bin/env python3
"""Add an equation sheet to jaredmellinger.com/sheets.

Usage:
  python3 tools/add_sheet.py "MAE 101 Statics" path/to/file.pdf "Midterm 1 sheet"
  python3 tools/add_sheet.py --list

The class is created if it doesn't exist (matched by name, case-insensitive).
PDFs are copied as-is. Images are resized to at most 2400 px on the long side
(needs Pillow). Files must stay under 25 MiB, Cloudflare's per-file limit.
"""
import datetime, json, pathlib, re, shutil, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent / "public"
DATA = ROOT / "sheets-data" / "sheets.json"
LIMIT = 25 * 1024 * 1024
OK = {".pdf", ".png", ".jpg", ".jpeg", ".webp", ".gif"}

def slug(s):
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")[:50] or "item"

def main(a):
    d = json.loads(DATA.read_text(encoding="utf-8"))
    if a[:1] == ["--list"]:
        for c in d["classes"]:
            print(f'{c["id"]}\t{c["name"]}')
            for s in c["sheets"]:
                print(f'   {s["file"]}\t{s["title"]}')
        return
    name, src, title = a[0], pathlib.Path(a[1]), a[2]
    ext = src.suffix.lower()
    if ext not in OK:
        sys.exit(f"unsupported file type {ext}; use PDF, PNG, JPG, WEBP or GIF")
    c = next((c for c in d["classes"] if c["name"].lower() == name.lower()), None)
    if not c:
        cid = slug(name)
        while any(x["id"] == cid for x in d["classes"]):
            cid += "-2"
        c = {"id": cid, "name": name, "sheets": []}
        d["classes"].append(c)
        d["classes"].sort(key=lambda x: x["name"].lower())
    folder = ROOT / "sheets" / c["id"]
    folder.mkdir(parents=True, exist_ok=True)
    base = slug(title)
    fn = base + (".jpg" if ext in {".jpeg"} else ext)
    n = 2
    while (folder / fn).exists():
        fn = f"{base}-{n}{pathlib.Path(fn).suffix}"; n += 1
    out = folder / fn
    if ext in {".png", ".jpg", ".jpeg", ".webp"}:
        from PIL import Image
        im = Image.open(src)
        if max(im.size) > 2400:
            im.thumbnail((2400, 2400))
        if out.suffix == ".jpg":
            im.convert("RGB").save(out, quality=88)
        else:
            im.save(out)
    else:
        shutil.copyfile(src, out)
    size = out.stat().st_size
    if size > LIMIT:
        out.unlink()
        sys.exit(f"{fn} is {size/1048576:.1f} MB, over Cloudflare's 25 MiB limit; compress or split it")
    c["sheets"].append({"title": title, "file": fn, "added": datetime.date.today().isoformat(), "size": size})
    DATA.write_text(json.dumps(d, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f'{c["name"]}: added "{title}" as /sheets/{c["id"]}/{fn} ({size/1024:.0f} KB)')

if __name__ == "__main__":
    main(sys.argv[1:])
