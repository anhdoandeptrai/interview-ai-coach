$inputDocx='D:\interview-ai-coach\outputs\report_review\style_edited_placeholders.docx'
$outputDocx='D:\interview-ai-coach\outputs\report_review\style_edited.docx'
$outputPdf='D:\interview-ai-coach\outputs\report_review\style_edited.pdf'
$word=New-Object -ComObject Word.Application
$word.Visible=$false
$word.DisplayAlerts=0
$doc=$word.Documents.Open($inputDocx,$false,$false,$false)
$doc.Repaginate()
foreach($toc in $doc.TablesOfContents){ $toc.Update(); $toc.UpdatePageNumbers() }
$doc.Fields.Update() | Out-Null
foreach($sec in $doc.Sections){
  foreach($hdr in $sec.Headers){ $hdr.Range.Fields.Update() | Out-Null }
  foreach($ftr in $sec.Footers){ $ftr.Range.Fields.Update() | Out-Null }
}
$doc.Repaginate()
$captionPages=@{}
foreach($p in $doc.Paragraphs){
  $styleName=$p.Range.Style.NameLocal
  $t=$p.Range.Text.Trim()
  if($styleName -eq 'Caption' -and $t -match '^(Hình|Bảng) \d+\.'){ $captionPages[$t]=$p.Range.Information(1) }
}
$mode=''; $updated=0; $unmatched=@()
foreach($p in $doc.Paragraphs){
  $t=$p.Range.Text.Trim()
  if($t -eq 'DANH MỤC BẢNG'){ $mode='tables'; continue }
  if($t -eq 'DANH MỤC HÌNH'){ $mode='figures'; continue }
  if($t -eq 'TÓM TẮT'){ $mode=''; break }
  if(($mode -eq 'tables' -and $t -match '^Bảng \d+\.') -or ($mode -eq 'figures' -and $t -match '^Hình \d+\.')){
    $tabIndex=$t.IndexOf("`t")
    if($tabIndex -ge 0){
      $caption=$t.Substring(0,$tabIndex).Trim()
      if($captionPages.ContainsKey($caption)){
        $range=$p.Range.Duplicate
        $range.Start=$p.Range.Start+$tabIndex+1
        $range.End=$p.Range.End-1
        $range.Text=[string]$captionPages[$caption]
        $updated++
      } else { $unmatched += $caption }
    } else { $unmatched += $t }
  }
}
$doc.Repaginate()
$mainAdj=0; $mainPhys=0; $refAdj=0; $refPhys=0
foreach($p in $doc.Paragraphs){
  $styleName=$p.Range.Style.NameLocal; $t=$p.Range.Text.Trim()
  if($styleName -eq 'Heading 1' -and $t.Contains('MỞ ĐẦU')){ $mainAdj=$p.Range.Information(1); $mainPhys=$p.Range.Information(3) }
  if($styleName -eq 'Heading 1' -and $t.Contains('TÀI LIỆU THAM KHẢO')){ $refAdj=$p.Range.Information(1); $refPhys=$p.Range.Information(3) }
}
$pages=$doc.ComputeStatistics(2)
$doc.SaveAs2($outputDocx,16)
$doc.ExportAsFixedFormat($outputPdf,17)
"PAGES=$pages MAIN=$mainAdj/$mainPhys REF=$refAdj/$refPhys MAIN_BODY=$($refAdj-$mainAdj) ENDMATTER=$($pages-$refPhys+1) CAPTIONS=$($captionPages.Count) LIST_ENTRIES_UPDATED=$updated UNMATCHED=$($unmatched -join ';')"
$doc.Close(0); $word.Quit()
[System.Runtime.InteropServices.Marshal]::ReleaseComObject($doc) | Out-Null
[System.Runtime.InteropServices.Marshal]::ReleaseComObject($word) | Out-Null

