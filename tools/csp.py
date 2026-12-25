"""Writes the fingerprints of the inline scripts in index.html into its content policy. Run after changing one: python3 tools/csp.py"""
import base64, hashlib, pathlib, re
f = pathlib.Path(__file__).parent.parent / 'index.html'; s = f.read_text()
marks = ' '.join("'sha256-" + base64.b64encode(hashlib.sha256(x.encode()).digest()).decode() + "'" for x in re.findall(r'<script>(.*?)</script>', s, re.S))
s = re.sub(r"(script-src [^;]*?)(?: 'sha256-[^']+')+", lambda m: m[1] + ' ' + marks, s, count=1); f.write_text(s)
