import json,sys
from pathlib import Path
p=Path(sys.argv[1]); d=json.loads(p.read_text(encoding='utf-8')); print(type(d).__name__,len(d)); print(json.dumps(d[:8] if isinstance(d,list) else d,ensure_ascii=False,indent=2)[:5000])
