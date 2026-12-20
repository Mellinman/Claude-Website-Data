#!/usr/bin/env python3
"""Add a study set to public/study-data/sets.json (served at jaredmellinger.com/study).

Usage:
  python3 tools/add_study_set.py "Set title" cards.txt            # new set
  python3 tools/add_study_set.py --to <set-id> cards.txt          # append to a set
  python3 tools/add_study_set.py --list                           # show sets

cards.txt: one card per line, term and definition separated by a tab
(Quizlet's "Copy text" export). A .csv file is read as term,definition.
Ids are generated once and never change, so visitors' progress stays attached.
"""
import csv, json, re, secrets, sys, pathlib

DATA = pathlib.Path(__file__).resolve().parent.parent / "public" / "study-data" / "sets.json"

def load():
    return json.loads(DATA.read_text(encoding="utf-8"))

def save(d):
    DATA.write_text(json.dumps(d, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")

def new_id(taken, prefix=""):
    while True:
        i = prefix + secrets.token_hex(4)
        if i not in taken:
            taken.add(i)
            return i

def read_cards(path):
    p = pathlib.Path(path)
    text = p.read_text(encoding="utf-8-sig").replace("\r\n", "\n").replace("\r", "\n")
    rows = []
    if p.suffix.lower() == ".csv" and "\t" not in text:
        for r in csv.reader(text.splitlines()):
            if r and any(x.strip() for x in r):
                rows.append((r[0].strip(), ",".join(r[1:]).strip()))
    else:
        for line in text.split("\n"):
            if not line.strip():
                continue
            t, _, d = line.partition("\t")
            rows.append((t.strip(), d.strip()))
    return rows

def main(a):
    d = load()
    if a[:1] == ["--list"]:
        for s in d["sets"]:
            print(f'{s["id"]}\t{len(s["cards"])} cards\t{s["title"]}')
        return
    taken = {s["id"] for s in d["sets"]} | {c["id"] for s in d["sets"] for c in s["cards"]}
    if a[:1] == ["--to"]:
        sid, path = a[1], a[2]
        s = next(s for s in d["sets"] if s["id"] == sid)
    else:
        title, path = a[0], a[1]
        slug = re.sub(r"[^a-z0-9]+", "-", title.lower()).strip("-")[:40] or "set"
        sid = slug if slug not in taken else new_id(taken, slug + "-")
        taken.add(sid)
        s = {"id": sid, "title": title, "cards": []}
        d["sets"].append(s)
    rows = read_cards(path)
    bad = [i + 1 for i, (t, dd) in enumerate(rows) if not t or not dd]
    for t, dd in rows:
        s["cards"].append({"id": new_id(taken), "t": t, "d": dd})
    save(d)
    print(f'{s["title"]} ({s["id"]}): +{len(rows)} cards, {len(s["cards"])} total')
    if bad:
        print("rows missing a term or definition:", bad)

if __name__ == "__main__":
    main(sys.argv[1:])
