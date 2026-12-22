"""Adds one source file to the end of an ONLYOFFICE sdkjs build list."""
import json
import sys

path, name = sys.argv[1:3]
config = json.load(open(path))
sdk = config.get("sdk", config)
if name not in sdk["common"]:
    sdk["common"].append(name)
json.dump(config, open(path, "w"), indent=2)
print("added", name)
