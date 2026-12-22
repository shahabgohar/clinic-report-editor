"""Puts our own words in place of some of ONLYOFFICE's, in one of its translation files."""
import json
import sys

path, ours = sys.argv[1:3]
words = json.load(open(path, encoding="utf-8"))
changes = json.load(open(ours, encoding="utf-8"))
missing = [key for key in changes if key not in words]
if missing:
    sys.exit("not in %s: %s" % (path, ", ".join(missing)))
words.update(changes)
json.dump(words, open(path, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
print("set", len(changes), "words in", path)
