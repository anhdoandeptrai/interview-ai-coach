$src='C:\Users\ADMIN\Downloads\BAO CAO DE TAI NCKH_Interview_AI_Coach_2026_Thầy Tuấn formated.docx'
$pdf='D:\interview-ai-coach\outputs\report_review\original.pdf'
$word=New-Object -ComObject Word.Application
$word.Visible=$false
$word.DisplayAlerts=0
$doc=$word.Documents.Open($src,$false,$true,$false)
$doc.Repaginate()
"Pages=$($doc.ComputeStatistics(2)) Words=$($doc.ComputeStatistics(0))"
foreach($p in $doc.Paragraphs){
  $s=$p.Range.Style.NameLocal
  $t=$p.Range.Text.Trim("`r","`n"," ")
  if($s -eq 'Heading 1' -and $t){ "H1|$($p.Range.Information(1))|$($p.Range.Information(3))|$t" }
}
$doc.ExportAsFixedFormat($pdf,17)
$doc.Close(0)
$word.Quit()
[System.Runtime.InteropServices.Marshal]::ReleaseComObject($doc) | Out-Null
[System.Runtime.InteropServices.Marshal]::ReleaseComObject($word) | Out-Null
