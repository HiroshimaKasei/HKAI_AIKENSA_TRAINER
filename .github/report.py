"""Run a command and, when it fails, repeat the reason as GitHub annotations, which are readable without signing in.

    python .github/report.py <command> [arguments...]
"""

import re
import subprocess
import sys

process = subprocess.Popen(sys.argv[1:], stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True,
                           encoding="utf-8", errors="replace")
lines = []
for line in process.stdout:
    print(line, end="", flush=True)
    lines.append(line)
code = process.wait()
if code:
    output = "".join(lines)
    # unittest prints one block per failed test; anything else is described by its last lines.
    blocks = re.findall(r"^(?:ERROR|FAIL): .*?(?=^={70}$|^Ran \d+ tests|\Z)", output, re.M | re.S)
    # GitHub keeps ten annotations per step.
    if len(blocks) > 9:
        names = "\n".join(block.splitlines()[0] for block in blocks[9:])
        blocks = blocks[:9] + [f"{len(blocks) - 9} more:\n{names}"]
    for block in blocks or ["".join(lines[-60:])]:
        text = block.strip()[-3500:].replace("%", "%25").replace("\r", "").replace("\n", "%0A")
        print(f"::error::{text}", flush=True)
sys.exit(code)
