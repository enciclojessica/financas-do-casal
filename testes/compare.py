#!/usr/bin/env python3
# Compara duas execuções do roteiro (versão atual x nova). Uso: compare.py a.json b.json
import json, sys, difflib
a, b = (json.load(open(p)) for p in sys.argv[1:3])
def canon(x): return json.dumps(x, sort_keys=True, ensure_ascii=False)
diffs = 0
if len(a) != len(b): print(f'número de passos diferente: {len(a)} x {len(b)}'); diffs += 1
for x, y in zip(a, b):
    if x.get('label') != y.get('label'): print('passos fora de ordem:', x.get('label'), '|', y.get('label')); diffs += 1; continue
    for k in sorted(set(x) | set(y)):
        vx, vy = x.get(k), y.get(k)
        if k == 'writes':
            vx = sorted(canon(w) for w in (vx or [])); vy = sorted(canon(w) for w in (vy or []))
        if vx != vy:
            diffs += 1
            print(f'\n### {x["label"]} :: {k}')
            if isinstance(vx, str) and isinstance(vy, str):
                sx, sy = vx.replace('><', '>\n<').split('\n'), vy.replace('><', '>\n<').split('\n')
                for line in list(difflib.unified_diff(sx, sy, 'atual', 'nova', n=2, lineterm=''))[:40]: print('  ', line[:220])
            else:
                print('   atual:', str(vx)[:700]); print('   nova :', str(vy)[:700])
print(f'\n{len(a)} passos comparados, {diffs} diferença(s).')
