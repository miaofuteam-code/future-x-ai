"""Generate an English workspace from the same Chinese source and identical scripts.

Only exact text nodes and known display attributes are translated. Fail closed on
missing copy, leaving HTML structure, IDs, data and financial logic unchanged.
"""
from pathlib import Path
import re
import html

ROOT = Path(__file__).resolve().parent
COPY = dict(line.split('\t',1) for line in (ROOT / 'en.tsv').read_text().splitlines() if line.strip())
HAN = re.compile(r'[\u3400-\u9fff]')
def translate(src):
    def get(value):
        if not HAN.search(value): return value
        if value not in COPY: raise ValueError(f'Missing English copy: {value}')
        return html.escape(COPY[value], quote=True)
    src = re.sub(r'>([^<>]+)<', lambda m: '>'+get(m[1])+'<',src)
    src = re.sub(r'(aria-label|placeholder)="([^"]*)"', lambda m: m[1]+'="'+get(m[2])+'"',src)
    return src.replace('lang="zh-CN"', 'lang="en"',1)
