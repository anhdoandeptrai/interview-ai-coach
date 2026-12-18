from openpyxl import load_workbook
from pathlib import Path
import sys
for arg in sys.argv[1:]:
 p=Path(arg); w=load_workbook(p,data_only=True,read_only=False); print('\nFILE',p,'sheets',w.sheetnames)
 for s in w:
  print('SHEET',s.title,s.calculate_dimension(),'rows',s.max_row,'cols',s.max_column)
  for row in s.iter_rows(min_row=1,max_row=min(s.max_row or 1,25),values_only=True):
   vals=tuple(x for x in row[:10]); print(' ',vals)
