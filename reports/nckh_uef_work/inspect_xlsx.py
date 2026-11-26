from openpyxl import load_workbook
from pathlib import Path
import sys
for arg in sys.argv[1:]:
 p=Path(arg); print('\nFILE',p,'bytes',p.stat().st_size)
 w=load_workbook(p,data_only=True,read_only=True)
 for s in w:
  print('SHEET',s.title,s.max_row,s.max_column)
  for row in s.iter_rows(min_row=1,max_row=min(s.max_row,16),values_only=True): print(' ',row[:10])
