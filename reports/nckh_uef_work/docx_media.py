import zipfile,sys
from pathlib import Path
for p in sys.argv[1:]:
 with zipfile.ZipFile(p) as z:
  print(p,[n for n in z.namelist() if n.startswith('word/media/')])
