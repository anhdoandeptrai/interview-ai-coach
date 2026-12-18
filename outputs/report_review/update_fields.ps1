$input='D:\interview-ai-coach\outputs\report_review\edited_placeholders.docx'
$output='D:\interview-ai-coach\outputs\report_review\fields_updated.docx'
$pdf='D:\interview-ai-coach\outputs\report_review\fields_updated.pdf'
$log='D:\interview-ai-coach\outputs\report_review\word_update_log.txt'
$word=New-Object -ComObject Word.Application
$word.Visible=$false
$word.DisplayAlerts=0
$doc=$word.Documents.Open($input,$false,$false,$false)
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
  $t=$p.Range.Text.Trim("`r","`n")
  if($styleName -eq 'Caption' -and ($t -match '^(Hình|Bảng) \d+\.')){
    $captionPages[$t]=$p.Range.Information(1)
  }
}
# Update the two static exhibit lists from the final caption locations.
$inList=$false
foreach($p in $doc.Paragraphs){
  $t=$p.Range.Text.Trim("`r","`n")
  if($t -eq 'DANH MỤC BẢNG' -or $t -eq 'DANH MỤC HÌNH'){ $inList=$true; continue }
  if($inList -and ($t -eq 'TÓM TẮT')){ break }
  if($inList -and $t -match '^(Bảng|Hình) \d+\.'){
    $tabIndex=$t.IndexOf("`t")
    if($tabIndex -ge 0){
      $caption=$t.Substring(0,$tabIndex).Trim()
      if($captionPages.ContainsKey($caption)){
        $range=$p.Range.Duplicate
        $range.Start=$p.Range.Start+$tabIndex+1
        $range.End=$p.Range.End-1
        $range.Text=[string]$captionPages[$caption]
      }
    }
  }
}
$doc.Repaginate()
$doc.SaveAs2($output,16)
$pages=$doc.ComputeStatistics(2)
$mainPage=0; $mainPhys=0; $refPage=0; $refPhys=0
$chapters=@()
foreach($p in $doc.Paragraphs){
  $styleName=$p.Range.Style.NameLocal
  $t=$p.Range.Text.Trim("`r","`n"," ","`f")
  if($styleName -eq 'Heading 1'){
    $adj=$p.Range.Information(1); $phys=$p.Range.Information(3)
    $chapters += "$adj|$phys|$t"
    if($t -eq 'MỞ ĐẦU'){ $mainPage=$adj; $mainPhys=$phys }
    if($t -eq 'TÀI LIỆU THAM KHẢO'){ $refPage=$adj; $refPhys=$phys }
  }
}
$doc.ExportAsFixedFormat($pdf,17)
"PAGES=$pages MAIN_START_ADJ=$mainPage MAIN_START_PHYS=$mainPhys REF_START_ADJ=$refPage REF_START_PHYS=$refPhys MAIN_BODY_PAGES=$($refPage-$mainPage) ENDMATTER_PHYS=$($pages-$refPhys+1) TOC_COUNT=$($doc.TablesOfContents.Count)"
"H1S="+$chapters -join ';'
"CAPTIONS="+$captionPages.Count
$doc.Close(0)
$word.Quit()
[System.Runtime.InteropServices.Marshal]::ReleaseComObject($doc) | Out-Null
[System.Runtime.InteropServices.Marshal]::ReleaseComObject($word) | Out-Null
