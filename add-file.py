"""Adds one source file to an ONLYOFFICE sdkjs build list: to the end of the main part, or, with
"after <file>", right after that file in the part that loads first."""
import json
import sys

path, name = sys.argv[1:3]
after = sys.argv[4] if len(sys.argv) > 4 else None
config = json.load(open(path))
sdk = config.get("sdk", config)
if after:
    if name not in sdk["min"]:
        sdk["min"].insert(sdk["min"].index(after) + 1, name)
elif name not in sdk["common"]:
    sdk["common"].append(name)
json.dump(config, open(path, "w"), indent=2)
print("added", name)
