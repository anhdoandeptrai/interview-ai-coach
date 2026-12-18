import re, json, os
from copy import deepcopy
from docx import Document
from docx.text.paragraph import Paragraph
from docx.table import Table
from docx.oxml import OxmlElement
from docx.oxml.ns import qn

src = r'C:/Users/ADMIN/Downloads/BAO CAO DE TAI NCKH_Interview_AI_Coach_2026_Thầy Tuấn formated.docx'
out = r'D:/interview-ai-coach/outputs/report_review/edited_placeholders.docx'
log = []
doc = Document(src)
body = doc._element.body
P = qn('w:p'); TBL = qn('w:tbl'); PPR = qn('w:pPr'); R = qn('w:r'); RPR = qn('w:rPr'); WT = qn('w:t'); DRAW = qn('w:drawing'); PICT = qn('w:pict')

def blocks(): return list(body.iterchildren())
def ptext(el):
    if el.tag != P: return ''
    return Paragraph(el, doc).text or ''
def style(el):
    if el.tag != P: return ''
    try: return Paragraph(el, doc).style.name
    except Exception: return ''
def norm(s): return re.sub(r'\s+', ' ', (s or '').replace('\x0c',' ')).strip()
def has_drawing(el): return el.tag == P and bool(el.xpath('.//w:drawing|.//w:pict'))
def direct_paragraphs(): return [e for e in blocks() if e.tag == P]
def paragraph_by(style_name, exact=None, starts=None):
    for e in blocks():
        if e.tag != P or style(e) != style_name: continue
        t=norm(ptext(e))
        if exact is not None and t == exact: return e
        if starts is not None and t.startswith(starts): return e
    raise ValueError(f'paragraph not found style={style_name} exact={exact} starts={starts}')
def first_text_run_props(el):
    for r in el.findall(qn('w:r')):
        rp=r.find(RPR)
        if rp is not None: return deepcopy(rp)
    return None
def replace_para_text(el, text):
    old_rpr=first_text_run_props(el)
    for child in list(el):
        if child.tag != PPR: el.remove(child)
    run=OxmlElement('w:r')
    if old_rpr is not None: run.append(old_rpr)
    t=OxmlElement('w:t'); t.text=text
    if text[:1].isspace() or text[-1:].isspace(): t.set(qn('xml:space'),'preserve')
    run.append(t); el.append(run)
def template_for(style_name):
    for e in blocks():
        if e.tag == P and style(e) == style_name and ptext(e).strip() and not has_drawing(e): return e
    raise ValueError('no paragraph template for '+style_name)
def new_para(style_name,text):
    template=template_for(style_name)
    el=deepcopy(template)
    replace_para_text(el,text)
    return el
def add_after(anchor, elements):
    cur=anchor
    for el in elements:
        cur.addnext(el); cur=el
def remove_between(start, end, include_start=False):
    arr=blocks(); i=arr.index(start); j=arr.index(end)
    first=i if include_start else i+1
    doomed=arr[first:j]
    for e in doomed: body.remove(e)
    return len(doomed)
def remove_section(start, end): return remove_between(start,end,True)
def caption_number(text,label):
    m=re.match(r'^'+re.escape(label)+r'\s+(\d+)\.', norm(text))
    return int(m.group(1)) if m else None

# 1) Remove the technology inventory duplicated in Chapter 3 and keep a concise evidence-based overview.
ch2tech=paragraph_by('Heading 2', starts='2.9. Tổng quan các thành phần kỹ thuật')
ch2concl=paragraph_by('Heading 2', starts='2.10. Kết luận chương')
removed=remove_section(ch2tech,ch2concl)
replace_para_text(ch2concl,'2.9. Kết luận chương')
log.append(f'Removed Chapter 2 technical overview blocks: {removed}')

ch3=paragraph_by('Heading 1', exact='CÔNG NGHỆ SỬ DỤNG')
ch4=paragraph_by('Heading 1', exact='PHÂN TÍCH BÀI TOÁN, YÊU CẦU VÀ CÁC LUỒNG CHỨC NĂNG')
removed=remove_between(ch3,ch4)
ch3_content=[
 ('Normal','Chương này giới thiệu các nhóm công nghệ xuất hiện trong phiên bản mã nguồn được khảo sát và vai trò của chúng trong sản phẩm. Phạm vi gồm ứng dụng người học, hai cổng nghiệp vụ, dịch vụ dữ liệu, xử lý AI và công cụ kiểm tra. Danh sách được rút từ snapshot mã nguồn và tài liệu dự án; phiên bản thư viện được xác định theo cấu hình tại thời điểm khảo sát. Sự hiện diện của một gói trong kho mã không xác nhận gói đó đang được bật hoặc vận hành ổn định trên môi trường triển khai [19].'),
 ('Heading 2','3.1. Ứng dụng và cổng nghiệp vụ'),
 ('Normal','Ứng dụng người học được xây dựng bằng Flutter và Dart. Giao diện chia thành các bước chọn tài liệu, thiết lập buổi luyện, kiểm tra thiết bị, trả lời và xem phản hồi. Các trạng thái như đang tải, chờ câu hỏi, thiếu quyền hoặc đã có kết quả được thể hiện riêng để người học biết bước tiếp theo. Lớp ứng dụng gọi API và chuyển phản hồi thành mô hình dữ liệu mà màn hình sử dụng; việc kiểm tra định dạng vẫn cần thực hiện với dữ liệu nhận từ mạng [19].'),
 ('Normal','Hai cổng recruiter và quản trị dùng React cùng TypeScript. Chúng cung cấp các luồng tạo tin tuyển dụng, xem hồ sơ, quản lý tổ chức, kiểm duyệt và theo dõi hoạt động. Các giao diện dùng chung hợp đồng dữ liệu nhưng khác vai trò và phạm vi thao tác. Việc ẩn một nút không thay thế kiểm tra quyền ở phía máy chủ; các hành động đọc, sửa và xuất dữ liệu cần được giới hạn theo tài khoản và quan hệ nghiệp vụ [10], [19].'),
 ('Heading 2','3.2. Dịch vụ, dữ liệu và ranh giới máy chủ'),
 ('Normal','Nhánh mà các giao diện được khảo sát đang cấu hình gọi sử dụng API chạy trên Cloudflare Worker. Hợp đồng OpenAPI mô tả các nhóm yêu cầu; D1 lưu dữ liệu quan hệ của hoạt động, còn các cơ chế lưu trữ và hàng đợi hỗ trợ tệp hoặc tác vụ cần xử lý sau. Cấu hình binding và migration giúp xác định cấu trúc được khai báo, nhưng không cho biết một tác vụ đã chạy thành công trên môi trường thật. Vì vậy, báo cáo phân biệt bằng chứng trong mã với bằng chứng vận hành [1], [10], [11].'),
 ('Normal','Kho mã cũng có một nhánh NestJS dùng PostgreSQL và Prisma, cùng các thành phần xử lý nền riêng. Các model và endpoint ở nhánh này không được gộp với D1 chỉ vì tên miền nghiệp vụ giống nhau. Trong phạm vi khảo sát, chưa có căn cứ để khẳng định hai nhánh đồng bộ dữ liệu hoặc cùng phục vụ các giao diện hiện tại. Schema và migration được dùng để mô tả cấu trúc dự kiến, không phải số lượng bản ghi hay trạng thái triển khai [12], [19].'),
 ('Heading 2','3.3. AI và xử lý tài liệu'),
 ('Normal','Luồng tài liệu ưu tiên đọc lớp văn bản sẵn có trong PDF. Với bản quét, ứng dụng có thể kết xuất trang thành ảnh và nhận dạng chữ trên thiết bị; kết quả được dùng để chuẩn bị câu hỏi hoặc hỗ trợ đối chiếu CV. Độ rõ, hướng trang, ngôn ngữ và chất lượng bản quét ảnh hưởng nội dung trích xuất. Một chuỗi văn bản đọc được không đồng nghĩa nội dung đã đầy đủ hoặc phù hợp với mọi mục đích, nên báo cáo giữ giới hạn này khi mô tả đầu ra [2], [11], [19].'),
 ('Normal','Gemini được dùng ở một số bước tạo câu hỏi, nhận xét và so khớp hồ sơ; một số luồng có thể chuyển sang cách xử lý theo quy tắc khi dịch vụ ngoài không sẵn sàng. Ứng dụng còn thu thập bản chép lời và một số tín hiệu từ camera để hỗ trợ luyện tập. Các tín hiệu này phụ thuộc sự đồng ý, thiết bị và điều kiện thu thập. Phát hiện khuôn mặt hoặc nhãn ảnh không được xem như kết luận về cảm xúc, tính cách hay năng lực; các tiêu chí chấm và cách diễn giải được trình bày tại Chương 6 [4], [9], [14].'),
 ('Heading 2','3.4. Triển khai và kiểm tra'),
 ('Normal','Cấu hình trong kho mã cho thấy các công cụ được dùng để build, kiểm tra kiểu dữ liệu, chạy kiểm thử giao diện, kiểm thử API và đóng gói ứng dụng. Các công cụ này phục vụ những tầng khác nhau: kiểm thử đơn vị xác nhận quy tắc nhỏ, kiểm thử tích hợp kiểm tra trao đổi giữa thành phần, còn thử nghiệm trên thiết bị xác nhận quyền truy cập và cảm biến thực. Kết quả ở một tầng không tự đại diện cho toàn hệ thống [19].'),
 ('Normal','Hồ sơ kiểm thử lịch sử ngày 18/10/2026 ghi nhận 54/55 ca đạt và một ca bị chặn ở nhận dạng lời nói thật trên Android. Đây là kết quả của bộ ca và môi trường được ghi trong workbook, không phải phép đo chất lượng AI hoặc hiệu quả học tập. Chương 7 trình bày phạm vi và cách dùng kết quả này; việc nghiệm thu lại cần gắn với phiên bản, thiết bị và cấu hình cụ thể [20].')]
add_after(ch3,[new_para(s,t) for s,t in ch3_content])
log.append(f'Replaced Chapter 3 content blocks: {removed}; added concise overview')

# 2) Keep the three summary use-case tables and replace the eight detailed catalogs with one short note.
h49=paragraph_by('Heading 3', starts='4.9.4.')
h410=paragraph_by('Heading 2', starts='4.10.')
removed=remove_between(h49,h410)
replace_para_text(h49,'4.9.4. Phạm vi đặc tả')
add_after(h49,[new_para('Normal','Ba bảng tình huống phía trên giữ lại các luồng chính của người học, nhà tuyển dụng và quản trị viên. Danh mục từng màn hình, tệp nguồn và mọi bước ngoại lệ được lược khỏi bản in để tránh lặp; các luồng được đối chiếu với đặc tả và mã nguồn dự án [19], [60].')])
log.append(f'Replaced detailed Chapter 4 catalogs: {removed} blocks')

# 3) Shorten the data-model appendix in Chapter 5 and remove long implementation catalogs.
h571=paragraph_by('Heading 3', starts='5.7.1.')
for e in blocks():
    if e.tag==P and ptext(e).startswith('Bản đặc tả bổ sung vai trò quản trị cấp hệ thống'):
        replace_para_text(e,'Bảng 34 tóm tắt quyền theo vai trò. Các danh mục dài về gói mã, khóa lưu trữ, bảng D1, kho tệp và endpoint được lược khỏi bản in; phần phân tích giữ lại các miền dữ liệu, ranh giới quyền và khác biệt giữa hai nhánh đã nêu ở Chương 5 [11], [12], [19].')
        break
# remove the redundant paragraph after the long endpoint table
for e in list(blocks()):
    if e.tag==P and ptext(e).startswith('Nhánh NestJS dùng PostgreSQL và Prisma. Bản đặc tả liệt kê 25 mô hình'):
        body.remove(e); break

# 4) Remove duplicated function-by-function and scoring recap in Chapter 6; keep a concise data-cycle explanation.
h68=paragraph_by('Heading 2', starts='6.8. Cách hệ thống xử lý các chức năng chính')
h69=paragraph_by('Heading 2', starts='6.9. Phân tích chu trình dữ liệu và phản hồi AI')
removed=remove_section(h68,h69)
replace_para_text(h69,'6.8. Chu trình dữ liệu và phản hồi AI')
h610=paragraph_by('Heading 2', starts='6.10. Cách tính điểm và đối chiếu hồ sơ')
new69=[
 'Chu trình dữ liệu gắn mỗi tài liệu với chủ sở hữu, mỗi câu trả lời với câu hỏi và phiên luyện, còn mỗi kết quả với tiêu chí và nguồn tạo điểm. Quyền đồng ý cần đi cùng đúng mục đích; hội thoại AI coach tách biệt với hội thoại giữa ứng viên và nhà tuyển dụng. Cách tổ chức này giúp hạn chế phản hồi sai ngữ cảnh và kiểm tra quyền truy cập [1], [11], [14].',
 'Khi gọi dịch vụ AI, hệ thống cần giới hạn dữ liệu gửi đi, kiểm tra cấu trúc phản hồi và cho người học đối chiếu nhận xét với câu trả lời gốc. Nhánh dùng mô hình ngoài và nhánh theo quy tắc có thể tạo đầu ra khác nhau; nhật ký cần cho biết phương thức, phiên bản và trạng thái xử lý. Kiểm tra cấu trúc không chứng minh nội dung đúng [2], [4], [11].',
 'Nếu thiếu âm thanh, hình ảnh hoặc tiêu chí đầu vào, hệ thống không tự tăng phần điểm còn lại để bù. Giao diện cần chỉ rõ thành phần nào chưa có dữ liệu, để người học không hiểu điểm tổng là kết quả đánh giá đầy đủ. Tín hiệu camera là đặc trưng kỹ thuật có thể bị ảnh hưởng bởi ánh sáng, góc quay và thiết bị; không dùng nhãn do mô hình sinh ra như kết luận cảm xúc [9], [14].',
 'Điểm CV hỗ trợ sắp xếp hồ sơ theo tiêu chí của từng tin, không phải xác suất được tuyển. Cách diễn đạt, từ đồng nghĩa và thông tin còn thiếu có thể làm thay đổi kết quả; nhà tuyển dụng vẫn cần đọc hồ sơ gốc. Hồ sơ hiện có chưa gồm benchmark độc lập về chất lượng AI, độ công bằng hoặc tác động tới kết quả tuyển dụng [14], [19].']
removed69=remove_between(h69,h610)
add_after(h69,[new_para('Normal',t) for t in new69])
log.append(f'Removed duplicated Chapter 6 function section blocks: {removed}; condensed data-cycle section from {removed69} blocks')
# Remove the separate score recap because the same formula and CV weights are already explained in 6.3 and 6.5.
h611=paragraph_by('Heading 2', starts='6.11. Kết luận chương')
removed=remove_section(h610,h611)
replace_para_text(h611,'6.9. Kết luận chương')
log.append(f'Removed duplicated Chapter 6 score recap blocks: {removed}')

# 5) Merge the repetitive evaluation plans in Chapter 7 into one compact, usable plan.
h76=paragraph_by('Heading 2', starts='7.6. Kế hoạch đánh giá tiếp theo')
h77=paragraph_by('Heading 2', starts='7.7. Đề cương chỉ số')
plan=[
 'Trước nghiên cứu người dùng, cần nghiệm thu các luồng chính trên thiết bị và môi trường đích. Mỗi ca ghi phiên bản ứng dụng, vai trò, dữ liệu đã được phép dùng, thiết bị, thao tác, kết quả mong đợi và bằng chứng. Với AI, ghi dịch vụ, phiên bản mô hình, ngôn ngữ, trạng thái dự phòng và lỗi; không đưa khóa truy cập hoặc dữ liệu định danh vào hồ sơ.',
 'Chất lượng câu hỏi và phản hồi nên được đánh giá bằng tài liệu có quyền sử dụng và bộ tiêu chí định trước như mức liên quan, độ rõ, căn cứ, tính nhất quán và khả năng gợi ý hành động. Mời ít nhất hai người có chuyên môn chấm độc lập, báo cáo mức đồng thuận và phân tích loại lỗi. Kiểm tra riêng ảnh hưởng của ngôn ngữ, thiết bị và dữ liệu thiếu; không dùng điểm do hệ thống tạo làm chuẩn tham chiếu cho chính nó.',
 'Nếu đo tác động luyện tập, so sánh câu trả lời trước và sau trên nhiệm vụ tương đương nhưng chưa được luyện, do người chấm độc lập đánh giá theo cùng tiêu chí. Chọn trước kết quả chính, cách xử lý dữ liệu thiếu và cỡ mẫu; báo cáo mức hữu ích cảm nhận tách khỏi thay đổi kỹ năng. Thiết kế cần có đồng ý riêng cho CV, giọng nói hoặc hình ảnh, giới hạn thời gian lưu và cơ chế rút lui.',
 'Kết quả chỉ nên khái quát trong phạm vi phiên bản, điều kiện thiết bị và mẫu đã khảo sát. Chia dữ liệu theo người tham gia khi có nhiều lượt luyện, lưu cấu hình đủ để tái lập và kiểm tra riêng các nhóm ngôn ngữ hoặc thiết bị khi có đủ mẫu. Các bước này là kế hoạch cho nghiên cứu tiếp theo, chưa phải kết quả đã thực hiện.'
]
remove_between(h76,h77)
plan_paras=[new_para('Normal',t) for t in plan]
add_after(h76,plan_paras)
h78=paragraph_by('Heading 2', starts='7.8. Kết luận đánh giá')
remove_section(h77,h78)
replace_para_text(h78,'7.8. Kết luận chương')
validity=[
 ('Heading 2','7.7. Giới hạn suy luận và khả năng tái lập'),
 ('Normal','Kết quả kiểm thử cần được đọc theo đúng tầng và điều kiện đã ghi. Một ca PASS xác nhận hành vi trong kịch bản cụ thể, không chứng minh toàn bộ luồng ổn định trên mọi thiết bị. Mã nguồn cho biết cách xử lý được thiết kế; ảnh giao diện cho biết nội dung đã hiển thị trong một phiên; cả hai đều không thay thế log vận hành hoặc thử nghiệm người dùng. Vì vậy, hồ sơ 54/55 ca chỉ hỗ trợ nhận định về bộ tình huống ngày 18/10/2026, không đo mức tiến bộ của người học hay độ chính xác của phản hồi AI [19], [20].'),
 ('Normal','Các quy tắc dựa trên từ khóa, độ dài câu hoặc tín hiệu camera có thể phản ứng khác nhau theo ngôn ngữ, cách kể chuyện, thiết bị, ánh sáng và tiếng ồn. Báo cáo chưa có mẫu đại diện để ước lượng sai số theo nhóm hoặc kết luận tính công bằng. Face detection và nhãn do mô hình ảnh tạo ra không phải chuẩn tham chiếu cho cảm xúc; điểm CV cũng không phải xác suất tuyển dụng. Mọi so sánh trong tương lai cần tiêu chí độc lập, tài liệu được phép dùng và người chấm không dựa vào điểm do hệ thống tự tạo [9], [14].'),
 ('Normal','Để lặp lại một lần đánh giá, cần lưu commit, phiên bản thư viện và mô hình, cấu hình dịch vụ, cách đặt yêu cầu, thiết bị, dữ liệu thử và trạng thái đồng ý. Nếu có nhiều lượt từ cùng người tham gia, cần chia tập theo người thay vì theo lượt để tránh dữ liệu liên quan xuất hiện ở cả tập huấn luyện và kiểm tra. CV, giọng nói và hình ảnh cần được tối thiểu hóa, giới hạn người truy cập và có hạn lưu rõ ràng. Các điều kiện này là yêu cầu cho nghiên cứu tiếp theo; hồ sơ hiện tại chưa chứng minh một đánh giá độc lập đã được thực hiện [11], [19].')
]
add_after(plan_paras[-1],[new_para(style,text) for style,text in validity])
h79=paragraph_by('Heading 2', starts='7.9. Cách đọc kết quả')
h1ch8=paragraph_by('Heading 1', exact='THẢO LUẬN, KẾT LUẬN VÀ KIẾN NGHỊ')
removed=remove_section(h79,h1ch8)
log.append(f'Removed repetitive Chapter 7 evaluation/validity sections: {removed} blocks')

# 6) Remove the repeated experimental-design plan from Chapter 8.
h85=paragraph_by('Heading 2', starts='8.5. Thiết kế đánh giá thực nghiệm')
h86=paragraph_by('Heading 2', starts='8.6. Kết luận và kiến nghị')
removed=remove_section(h85,h86)
replace_para_text(h86,'8.5. Kết luận và kiến nghị')
log.append(f'Removed repeated Chapter 8 research plan blocks: {removed}')

# Replace a long admin figure range with the few screenshots retained in the main text.
for e in blocks():
    if e.tag==P and ptext(e).startswith('Cổng quản trị có chín trang điều hướng:'):
        replace_para_text(e,'Các hình Hình 21, Hình 24 và Hình 29 minh họa lần lượt trang tổng quan, khu vực AI và dữ liệu, và bước kiểm duyệt. Các giao diện khác được lược khỏi bản in vì lặp lại thao tác đã mô tả trong luồng nghiệp vụ [60].')
        break

# 7) Retain only selected main-body figures; remove duplicate screenshots with their source notes.
keep_figures={1,2,3,4,5,6,7,8,10,11,12,14,15,16,17,18,19,20,21,22,23,24,25,26,29,30,31,32,33,34,35,36,37,38,39,42}
keep_web={1,3,6,9,10,13,14,16,19,21,22,26,27}
keep_video={1,2,3,4}
image_paras=[e for e in blocks() if has_drawing(e)]
cap_paras=[]
for e in blocks():
    if e.tag==P and style(e)=='Caption' and re.match(r'^Hình\s+(?:\d+|W\d+|V\d+)\.',norm(ptext(e))): cap_paras.append(e)
body_arr=blocks(); used_images=set(); figure_pairs=[]
for cap in cap_paras:
    ci=body_arr.index(cap)
    candidates=[img for img in image_paras if img not in used_images and body_arr.index(img)<ci]
    if not candidates: raise RuntimeError('No preceding image paragraph for caption '+norm(ptext(cap)))
    img=candidates[-1]; used_images.add(img)
    note=None
    if ci+1<len(body_arr) and body_arr[ci+1].tag==P and norm(ptext(body_arr[ci+1])).startswith('Nguồn:'):
        note=body_arr[ci+1]
    figure_pairs.append((img,cap,note))
log.append(f'Figure image paragraphs={len(image_paras)}, caption paragraphs={len(cap_paras)}, unpaired front images={len(image_paras)-len(used_images)}')
for img,cap,note in figure_pairs:
    txt=norm(ptext(cap))
    m=re.match(r'^Hình\s+(\d+)\.',txt)
    w=re.match(r'^Hình\s+W(\d+)\.',txt)
    v=re.match(r'^Hình\s+V(\d+)\.',txt)
    keep=True
    if m: keep=int(m.group(1)) in keep_figures
    elif w: keep=int(w.group(1)) in keep_web
    elif v: keep=int(v.group(1)) in keep_video
    if not keep:
        if img.getparent() is body: body.remove(img)
        if cap.getparent() is body: body.remove(cap)
        if note is not None and note.getparent() is body: body.remove(note)
    elif w:
        replace_para_text(cap,re.sub(r'^Hình\s+W','Ảnh W',txt,count=1))
    elif v:
        replace_para_text(cap,re.sub(r'^Hình\s+V','Khung video V',txt,count=1))

# 8) Shorten the test appendix to 13 representative cases and curate web/video evidence captions.
app_test=paragraph_by('Heading 1', starts='PHỤ LỤC. DANH SÁCH CA KIỂM THỬ')
replace_para_text(app_test,'PHỤ LỤC. CA KIỂM THỬ TIÊU BIỂU')
for e in blocks():
    if e.tag==P and ptext(e).startswith('Bảng dưới đây ghi lại 55 ca'):
        replace_para_text(e,'Phụ lục giữ 13 ca kiểm thử đại diện cho các luồng người học, nhà tuyển dụng, quản trị và nền tảng. Hồ sơ ngày 18/10/2026 ghi nhận tổng cộng 54/55 ca đạt và một ca bị chặn; kết quả cùng giới hạn được trình bày tại Chương 7 [20].')
        break
# Select 13 cases, preserving the blocked Android speech-recognition case.
selected_cases={'MOB-AUTH-01','MOB-DOC-OCR-01','MOB-SPEECH-01','MOB-SCORE-01','MOB-CVMATCH-01','REC-AUTH-01','REC-CAND-01','ADM-MOD-01','ADM-AI-PRIV-01','SYS-QUEUE-01','SYS-BACKENDS-01','E2E-ADMIN-01','MOB-GEMINI-01'}
# Find appendix test table following its caption.
for i,e in enumerate(blocks()):
    if e.tag==P and norm(ptext(e)).startswith('Bảng PL1.'):
        arr=blocks(); tb=next((q for q in arr[i+1:] if q.tag==TBL),None)
        if tb is None: raise RuntimeError('Test table not found')
        table=Table(tb,doc)
        for row in list(table.rows)[1:]:
            ident=row.cells[0].text.strip()
            if ident not in selected_cases: tb.remove(row._tr)
        break
else: raise RuntimeError('Test table caption not found')
# Replace appendix screenshot intro.
app_images=paragraph_by('Heading 1', exact='PHỤ LỤC HÌNH ẢNH GIAO DIỆN INTERVIEW AI COACH')
for e in blocks():
    if e.tag==P and ptext(e).startswith('Phụ lục tập hợp toàn bộ 70 ảnh'):
        replace_para_text(e,'Phụ lục giữ 37 ảnh ứng dụng người học trong các bảng A–E, 13 ảnh đại diện từ hai cổng web và bốn cụm khung hình từ video trình diễn. Các mã ảnh W và V giúp đối chiếu hồ sơ dự án; số liệu, tên mẫu và trạng thái trong ảnh thuộc phiên minh họa, không phải kết quả từ mẫu người dùng [60].')
        break
# Clean headings that became empty if their web image set was removed.
# (All sections retain at least one selected image except J, which retains W22/W26/W27.)

# Remove implementation catalogs in Chapter 5 and the redundant video file catalog in Chapter 7.
def delete_caption_table(number):
    arr=blocks(); target=None
    for e in arr:
        if e.tag==P and style(e)=='Caption' and caption_number(ptext(e),'Bảng')==number:
            target=e; break
    if target is None: return False
    arr=blocks(); i=arr.index(target); tb=next((q for q in arr[i+1:] if q.tag==TBL),None)
    if tb is None: raise RuntimeError(f'table after caption {number} not found')
    to_delete=[target,tb]
    arr=blocks(); ti=arr.index(tb)
    if ti+1<len(arr) and arr[ti+1].tag==P and norm(ptext(arr[ti+1])).startswith('Nguồn:'): to_delete.append(arr[ti+1])
    for q in to_delete:
        if q.getparent() is body: body.remove(q)
    return True
for n in [33,35,36,37,38,39,40,19]:
    if delete_caption_table(n): log.append(f'Removed table catalog {n}')
# Ensure test table is still present and uses all 13 selected rows.

# 9) Remove redundant captions/tables list items and build fresh static lists with page placeholders.
# Capture body captions after all removals, but before re-numbering.
fig_caps=[]; table_caps=[]; test_cap=None
for e in blocks():
    if e.tag==P and style(e)=='Caption':
        t=norm(ptext(e))
        if re.match(r'^Hình\s+(\d+)\.',t): fig_caps.append(e)
        if re.match(r'^Bảng\s+\d+\.',t): table_caps.append(e)
        if t.startswith('Bảng PL1.'):
            test_cap=e
# Renumber figure captions sequentially by actual order in the body.
fig_map={}
for newnum,e in enumerate(fig_caps,1):
    old=caption_number(ptext(e),'Hình')
    if old is None: continue
    fig_map[old]=newnum
    text=norm(ptext(e)); title=re.sub(r'^Hình\s+\d+\.\s*','',text)
    replace_para_text(e,f'Hình {newnum}. {title}')
# Renumber table captions sequentially by actual order; include the appendix test table.
all_table_caps=[]
for e in blocks():
    if e.tag==P and style(e)=='Caption':
        t=norm(ptext(e))
        if re.match(r'^Bảng\s+\d+\.',t) or t.startswith('Bảng PL1.'):
            all_table_caps.append(e)
table_map={}
for newnum,e in enumerate(all_table_caps,1):
    text=norm(ptext(e))
    m=re.match(r'^Bảng\s+(\d+|PL1)\.\s*',text)
    old=m.group(1) if m else None
    title=text[m.end():] if m else text
    if old and old!='PL1': table_map[int(old)]=newnum
    elif old=='PL1': table_map['PL1']=newnum
    if old=='PL1': title=title.replace('Danh sách ca kiểm thử ngày','Ca kiểm thử tiêu biểu ngày')
    replace_para_text(e,f'Bảng {newnum}. {title}')
# Rewrite the admin figure cross-reference to the retained figures, then update figure/table references.
main_start=paragraph_by('Heading 1', exact='MỞ ĐẦU')
ref_heading=paragraph_by('Heading 1', exact='TÀI LIỆU THAM KHẢO')
# The source places a standalone page break immediately after this heading,
# leaving a nearly blank page. Let the first bibliography entry follow it.
refs_break=next((e for e in blocks()[blocks().index(ref_heading)+1:] if e.tag==P),None)
if refs_break is not None and refs_break.tag==P and not norm(ptext(refs_break)) and refs_break.xpath('.//w:br'):
    body.remove(refs_break)
body_arr=blocks(); start_i=body_arr.index(main_start); ref_i=body_arr.index(ref_heading)
body_blocks=body_arr[start_i:ref_i]
# Map references only in body text and tables, not captions or front-matter lists.
for block in body_blocks:
    paras=[block] if block.tag==P else list(block.iter(P))
    for p in paras:
        if style(p)=='Caption': continue
        for node in p.iter(WT):
            s=node.text or ''
            def range_repl(m,mp,label):
                a=int(m.group(1)); b=int(m.group(3))
                if a in mp and b in mp: return f'{label} {mp[a]}{m.group(2)}{mp[b]}'
                return m.group(0)
            s=re.sub(r'\bHình\s+(\d+)\s*([–-])\s*(\d+)\b',lambda m:range_repl(m,fig_map,'Hình'),s)
            s=re.sub(r'\bBảng\s+(\d+)\s*([–-])\s*(\d+)\b',lambda m:range_repl(m,table_map,'Bảng'),s)
            def single_repl(m,mp,label):
                n=int(m.group(1)); return f'{label} {mp[n]}' if n in mp else m.group(0)
            s=re.sub(r'\bHình\s+(\d+)\b',lambda m:single_repl(m,fig_map,'Hình'),s)
            s=re.sub(r'\bBảng\s+(\d+)\b',lambda m:single_repl(m,table_map,'Bảng'),s)
            node.text=s
# Check for dangling references to removed figure/table numbers and normalize only true dangling references.
valid_fig=set(fig_map.values()); valid_table=set(table_map.values())
unresolved=[]
for block in body_blocks:
    paras=[block] if block.tag==P else list(block.iter(P))
    for p in paras:
        if style(p)=='Caption': continue
        txt=''.join(n.text or '' for n in p.iter(WT))
        for m in re.finditer(r'\bHình\s+(\d+)\b',txt):
            if int(m.group(1)) not in valid_fig: unresolved.append(('figure',int(m.group(1)),txt[:220]))
        for m in re.finditer(r'\bBảng\s+(\d+)\b',txt):
            if int(m.group(1)) not in valid_table: unresolved.append(('table',int(m.group(1)),txt[:220]))
if unresolved:
    log.append('Unresolved caption references after mapping: '+json.dumps(unresolved,ensure_ascii=False))

# 10) Reorder citations by their first appearance; drop uncited bibliography entries.
ref_entries={}
for e in blocks():
    if e.tag==P:
        m=re.match(r'^\s*\[(\d+)\]',ptext(e))
        if m and e is not ref_heading: ref_entries[int(m.group(1))]=e
ref_ids=set(ref_entries)
# Scan body in reading order through paragraphs nested in tables.
first_order=[]; citation_counts={}
body_arr=blocks(); start_i=body_arr.index(main_start); ref_i=body_arr.index(ref_heading)
for block in body_arr[start_i:ref_i]:
    paras=[block] if block.tag==P else list(block.iter(P))
    for p in paras:
        text=''.join(n.text or '' for n in p.iter(WT))
        for m in re.finditer(r'(?<![A-Za-z0-9_])\[(\d+)\](?![A-Za-z0-9_])',text):
            old=int(m.group(1))
            if old in ref_ids:
                citation_counts[old]=citation_counts.get(old,0)+1
                if old not in first_order: first_order.append(old)
ref_map={old:new for new,old in enumerate(first_order,1)}
# Rewrite in-text citations while preserving run formatting.
for block in body_arr[start_i:ref_i]:
    paras=[block] if block.tag==P else list(block.iter(P))
    for p in paras:
        for node in p.iter(WT):
            s=node.text or ''
            s=re.sub(r'(?<![A-Za-z0-9_])\[(\d+)\](?![A-Za-z0-9_])',lambda m: f'[{ref_map[int(m.group(1))]}]' if int(m.group(1)) in ref_map else m.group(0),s)
            node.text=s
# Re-number and reorder only cited references.
appendix_heading=None
for e in blocks():
    if e.tag==P and style(e)=='Heading 1' and norm(ptext(e)).startswith('PHỤ LỤC.'):
        appendix_heading=e; break
if appendix_heading is None: raise RuntimeError('Appendix heading not found')
for old,e in ref_entries.items():
    if old not in ref_map:
        if e.getparent() is body: body.remove(e)
    else:
        for node in e.iter(WT):
            s=node.text or ''
            if re.match(r'^\s*\['+str(old)+r'\]',s):
                node.text=re.sub(r'^\s*\['+str(old)+r'\]',f'[{ref_map[old]}]',s,count=1)
                break
        if e.getparent() is body: body.remove(e)
ordered_refs=[ref_entries[old] for old in first_order]
for e in ordered_refs: appendix_heading.addprevious(e)
log.append(f'Reordered references: kept {len(ordered_refs)} of {len(ref_entries)}; citation occurrences={sum(citation_counts.values())}')
# Remove the source's explicit break after the references heading so [1] begins
# on the same page rather than leaving a title-only page.
arr=blocks(); rh_i=arr.index(ref_heading)
refs_break=next((e for e in arr[rh_i+1:] if e.tag==P),None)
if refs_break is not None and not norm(ptext(refs_break)) and refs_break.xpath('.//w:br'):
    body.remove(refs_break)
    log.append('Removed standalone bibliography page break')

# 11) Rebuild static lists of tables and figures. Word will calculate page values in a second pass.
def list_line(template,text):
    el=deepcopy(template)
    ppr=el.find(PPR)
    oldrpr=first_text_run_props(template)
    for c in list(el):
        if c.tag!=PPR: el.remove(c)
    r1=OxmlElement('w:r')
    if oldrpr is not None: r1.append(deepcopy(oldrpr))
    t=OxmlElement('w:t'); t.text=text; r1.append(t); el.append(r1)
    rtab=OxmlElement('w:r')
    if oldrpr is not None: rtab.append(deepcopy(oldrpr))
    rtab.append(OxmlElement('w:tab')); el.append(rtab)
    r2=OxmlElement('w:r')
    if oldrpr is not None: r2.append(deepcopy(oldrpr))
    t2=OxmlElement('w:t'); t2.text='0'; r2.append(t2); el.append(r2)
    return el
# Find front-matter section titles and reusable list line formatting.
title_b=paragraph_by('Title', exact='DANH MỤC BẢNG')
title_f=paragraph_by('Title', exact='DANH MỤC HÌNH')
title_summary=paragraph_by('Title', exact='TÓM TẮT')
arr=blocks(); ib=arr.index(title_b); iff=arr.index(title_f); isum=arr.index(title_summary)
old_table_lines=[e for e in arr[ib+1:iff] if e.tag==P]
old_figure_lines=[e for e in arr[iff+1:isum] if e.tag==P]
if not old_table_lines or not old_figure_lines: raise RuntimeError('Existing static lists not found')
table_template=old_table_lines[0]; figure_template=old_figure_lines[0]
# Read final caption texts in body, sorted in document order.
final_table_caps=[]; final_fig_caps=[]
for e in blocks():
    if e.tag==P and style(e)=='Caption':
        t=norm(ptext(e))
        if re.match(r'^Bảng\s+\d+\.',t): final_table_caps.append(t)
        if re.match(r'^Hình\s+\d+\.',t): final_fig_caps.append(t)
# Remove existing rows between each title and replace with placeholders.
for e in arr[ib+1:iff]:
    if e.getparent() is body: body.remove(e)
add_after(title_b,[list_line(table_template,t) for t in final_table_caps])
# Recalculate positions after inserting the table list.
arr=blocks(); title_f=paragraph_by('Title',exact='DANH MỤC HÌNH'); title_summary=paragraph_by('Title',exact='TÓM TẮT'); iff=arr.index(title_f); isum=arr.index(title_summary)
for e in arr[iff+1:isum]:
    if e.getparent() is body: body.remove(e)
add_after(title_f,[list_line(figure_template,t) for t in final_fig_caps])

# Save and report.
doc.save(out)
log.append(f'Final numbered figures={len(final_fig_caps)}, tables={len(final_table_caps)}')
log.append(f'Figure map={fig_map}')
log.append(f'Table map={table_map}')
log.append(f'Citation map={ref_map}')
with open(r'D:/interview-ai-coach/outputs/report_review/edit_log.json','w',encoding='utf-8') as f: json.dump(log,f,ensure_ascii=False,indent=2)
print('\n'.join(log))
print('OUTPUT',out,'BYTES',os.path.getsize(out))



