from __future__ import annotations

import json
import os
import re
import shutil
import zipfile
from pathlib import Path, PurePosixPath
from tempfile import NamedTemporaryFile

from docx import Document
from docx.enum.section import WD_SECTION
from docx.enum.table import WD_CELL_VERTICAL_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Inches, Pt
from expand_report import add_report_expansion


ROOT = Path(r"D:\interview-ai-coach")
SRC = ROOT / "reports" / "nckh_cap_thanh_pho" / "Bao_Cao_NCKH_Cap_Thanh_Pho.docx"
OUT_DIR = ROOT / "reports" / "nckh_uef"
OUT = OUT_DIR / "Bao_Cao_NCKH_UEF_Hoan_Chinh_150_200_Trang.docx"
TESTS = ROOT / "docs" / "testing" / "system-test-cases.json"
MOBILE = Path(r"D:\Downloads\mobile uef")
WEB = Path(r"D:\web-interview")
OUT_DIR.mkdir(parents=True, exist_ok=True)

DOC = Document(SRC)
P = list(DOC.paragraphs)


def setp(i: int, text: str) -> None:
    P[i].text = text


def remove_p(p) -> None:
    el = p._element
    parent = el.getparent()
    if parent is not None:
        parent.remove(el)


def set_caption(p, title: str, reset: bool = False) -> None:
    """Create a clean Word SEQ field while preserving a usable caption label."""
    old = p.text.strip()
    match = re.match(r"(Hình\s+\d+\.|Bảng\s+\d+\.)", old)
    if not match:
        p.text = title
        return
    label = re.sub(r"\s+", " ", match.group(1))
    field_label = "Hình" if label.startswith("Hình") else "Bảng"
    p.clear()
    p.add_run(label)
    fld = OxmlElement("w:fldSimple")
    code = f"SEQ {field_label} \\* ARABIC" + (" \\r 1" if reset else "")
    fld.set(qn("w:instr"), code)
    fld.set(qn("w:dirty"), "true")
    r = OxmlElement("w:r")
    t = OxmlElement("w:t")
    t.text = "1"
    r.append(t)
    fld.append(r)
    p._p.append(fld)
    p.add_run(". " + title)


def set_source(p, text: str) -> None:
    p.text = text


def put_picture(p, path: Path, width_inches: float) -> None:
    p.clear()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.add_run().add_picture(str(path), width=Inches(width_inches))


# Replace only the original screenshots selected for publication. The source
# screenshots are blank/sample states and are used solely to illustrate layout.
safe_images = {
    255: (MOBILE / "Screenshot_2026-11-20-14-02-45-847_com.example.interview_learner.jpg", 2.35),
    279: (MOBILE / "Screenshot_2026-11-20-13-46-37-534_com.example.interview_learner.jpg", 2.35),
    288: (MOBILE / "Screenshot_2026-11-20-13-46-45-263_com.example.interview_learner.jpg", 2.35),
    298: (WEB / "Screenshot 2026-11-20 141618.png", 6.0),
    312: (WEB / "Screenshot 2026-11-20 140837.png", 6.0),
    322: (WEB / "Screenshot 2026-11-20 141842.png", 6.0),
    327: (WEB / "Screenshot 2026-11-20 142137.png", 6.0),
}
for pidx, (path, _) in safe_images.items():
    if not path.exists():
        raise FileNotFoundError(path)

# Retain the cover logo and the five source-derived technical diagrams.
keep_original_image_paras = {4, 22, 370, 378, 398, 412, 429}
all_image_paras = [i for i, p in enumerate(P) if p._p.xpath(".//a:blip")]
kept_caption_data = {
    256: ("Màn hình đăng nhập ứng dụng Người học", "Nguồn: Ảnh giao diện do người dùng cung cấp (20/11/2026); dùng để minh họa bố cục, không xác nhận trạng thái máy chủ."),
    280: ("Danh sách việc làm trên ứng dụng Người học", "Nguồn: Ảnh giao diện do người dùng cung cấp (20/11/2026); không thể hiện kết quả đối chiếu CV hay dữ liệu tuyển dụng thật."),
    289: ("Trạng thái hộp thư trống trên ứng dụng Người học", "Nguồn: Ảnh giao diện do người dùng cung cấp (20/11/2026); chỉ minh họa trạng thái giao diện."),
    299: ("Màn hình đăng nhập cổng Nhà tuyển dụng", "Nguồn: Ảnh giao diện do người dùng cung cấp (20/11/2026); không xác nhận tài khoản hoặc dịch vụ đang hoạt động."),
    313: ("Danh sách tin tuyển dụng trên cổng Nhà tuyển dụng", "Nguồn: Ảnh giao diện do người dùng cung cấp (20/11/2026); dữ liệu hiển thị không được dùng làm kết quả vận hành."),
    323: ("Biểu mẫu tạo tin tuyển dụng trên cổng Nhà tuyển dụng", "Nguồn: Ảnh giao diện do người dùng cung cấp (20/11/2026); chỉ minh họa thành phần giao diện."),
    328: ("Màn hình đăng nhập cổng Quản trị", "Nguồn: Ảnh giao diện do người dùng cung cấp (20/11/2026); không xác nhận tài khoản hoặc trạng thái máy chủ."),
}
remove_indices = set()
for i in all_image_paras:
    if i in keep_original_image_paras or i in safe_images:
        continue
    remove_indices.add(i)
    # Remove the adjacent caption and source, if present.
    for j in (i + 1, i + 2):
        if j < len(P) and (P[j].text.strip().startswith("Hình ") or P[j].text.strip().startswith("Nguồn:")):
            remove_indices.add(j)

# Captions and source lines belonging to retained screenshots are rewritten.
for i, (path, width) in safe_images.items():
    put_picture(P[i], path, width)
    title, source = kept_caption_data[i + 1]
    set_caption(P[i + 1], title, reset=(i == 255))
    set_source(P[i + 2], source)

# Remove all other user screenshots, including every image with personal data,
# plus the unsupported chart of November 20 results.
for i in sorted(remove_indices, reverse=True):
    remove_p(P[i])

# Cover pages follow the supplied UEF template without administrative guesses.
cover = {
    5: "BÁO CÁO TỔNG KẾT",
    6: "ĐỀ TÀI KHOA HỌC VÀ CÔNG NGHỆ CẤP TRƯỜNG",
    7: "",
    8: "",
    9: "NGHIÊN CỨU VÀ XÂY DỰNG HỆ THỐNG HỖ TRỢ LUYỆN TẬP",
    10: "PHỎNG VẤN CÓ TÍCH HỢP TRÍ TUỆ NHÂN TẠO",
    11: "",
    12: "",
    13: "Chủ nhiệm đề tài: Dương Anh Đoàn",
    14: "Giảng viên hướng dẫn: Nguyễn Minh Tuấn",
    15: "Sản phẩm nghiên cứu: Interview AI Coach / UEF Coach AI",
    16: "Thành phố Hồ Chí Minh, năm 2026",
    23: "BÁO CÁO TỔNG KẾT",
    24: "ĐỀ TÀI KHOA HỌC VÀ CÔNG NGHỆ CẤP TRƯỜNG",
    25: "",
    26: "",
    27: "NGHIÊN CỨU VÀ XÂY DỰNG HỆ THỐNG HỖ TRỢ LUYỆN TẬP",
    28: "PHỎNG VẤN CÓ TÍCH HỢP TRÍ TUỆ NHÂN TẠO",
    29: "",
    30: "",
    31: "Chủ nhiệm đề tài: Dương Anh Đoàn",
    32: "Giảng viên hướng dẫn: Nguyễn Minh Tuấn",
    33: "Sản phẩm nghiên cứu: Interview AI Coach / UEF Coach AI",
    34: "",
    35: "",
    36: "Thành phố Hồ Chí Minh, năm 2026",
}
for i, text in cover.items():
    setp(i, text)

# Summary: original prose, modest claims, clear evidence boundary.
setp(164, """Đề tài nghiên cứu và xây dựng Interview AI Coach (UEF Coach AI), một hệ thống phần mềm hỗ trợ người học luyện tập phỏng vấn và thuyết trình. Báo cáo phân tích cơ sở lý thuyết về phỏng vấn có cấu trúc, phản hồi trong học tập và giới hạn của việc diễn giải biểu cảm khuôn mặt; sau đó mô tả yêu cầu, kiến trúc và các cơ chế xử lý dữ liệu trong ba phân hệ: ứng dụng Người học, cổng Nhà tuyển dụng và cổng Quản trị. Mã nguồn có nhánh API Cloudflare Worker/D1 cùng hai cổng web và ứng dụng Flutter; trong kho cũng có nhánh NestJS/PostgreSQL/BullMQ/FastAPI riêng, được xem là nhánh tham chiếu cục bộ. Kiểm kê mã xác nhận 9 migration và 28 câu lệnh tạo bảng D1; các con số này mô tả cấu trúc mã, không phải số liệu người dùng hay kết quả vận hành.\n\nPhương pháp gồm tổng quan tài liệu, đọc mã và cấu hình, đối chiếu tài liệu kiểm thử đã lưu, và xem ảnh giao diện do người dùng cung cấp. Hồ sơ kiểm thử gần nhất được ghi ngày 18/10/2026 có 55 ca: 54 PASS, 0 FAIL, 1 BLOCKED. Hai kiểm thử tích hợp Android được ghi nhận đạt; OCR cục bộ nhận dạng được văn bản, camera sẵn sàng và xử lý 20 khung hình, câu trả lời nhập bằng bàn phím được lưu và phiên được hoàn tất. Chưa có bản chép lời giọng nói nên ca kiểm thử nhận dạng lời nói vẫn bị chặn. Hồ sơ này có trước snapshot mã nguồn ngày 12/11/2026; việc rà soát kho mã ngày 20/11 không phải một lần chạy lại kiểm thử. Ảnh giao diện chỉ cho thấy bố cục, không chứng minh dịch vụ production đang hoạt động.\n\nĐóng góp của đề tài nằm ở thiết kế và hiện thực một nguyên mẫu phần mềm có phân quyền, kiểm soát đồng ý dữ liệu, xử lý tài liệu trên thiết bị và cơ chế phản hồi theo rubric. Báo cáo không kết luận về hiệu quả học tập, độ giá trị tâm trắc của điểm số, chất lượng Gemini, tính công bằng giữa các nhóm hay khả năng chịu tải vì chưa có nghiên cứu người dùng và dữ liệu đo tương ứng. Các kết quả được trình bày theo đúng nguồn và thời điểm ghi nhận; những phần chưa kiểm chứng được nêu thành giới hạn và hướng nghiên cứu tiếp theo.""")
setp(165, "Từ khóa: luyện tập phỏng vấn; phản hồi học tập; rubric; quyền riêng tư; kỹ thuật phần mềm.")
setp(166, "")
setp(167, "")

# Research questions, scope and method: avoid asserting deployment, 100% coverage,
# or a current-snapshot test that was not performed.
setp(189, "– RQ1 (Kiến trúc): Kho mã hiện tổ chức các phân hệ và hai nhánh máy chủ như thế nào, và những đánh đổi nào có thể nhận diện từ thiết kế đó?")
setp(190, "– RQ2 (Tích hợp AI và dự phòng): Các bước xử lý trên thiết bị, dịch vụ AI bên ngoài có điều kiện đồng ý, và nhánh xử lý cục bộ được bố trí ra sao? Những hành vi nào đã có kiểm thử ghi nhận?")
setp(191, "– RQ3 (Rubric và dữ liệu): Mã nguồn mô hình hóa rubric và đối chiếu CV như thế nào để người học có thể xem căn cứ, đồng thời hạn chế diễn giải quá mức khi thiếu tín hiệu?")
setp(192, "– RQ4 (Kiểm chứng): Hồ sơ kỹ thuật hiện có cho phép kết luận điều gì về chức năng và kiểm thử; những khía cạnh nào vẫn cần dữ liệu người dùng, chuyên gia hoặc phép đo riêng?")
setp(172, """Phỏng vấn tuyển dụng và thuyết trình trước hội đồng là những tình huống người học thường cần chuẩn bị. Cơ hội thực hành có thể khác nhau giữa ngành học, khóa học và từng cá nhân; báo cáo này không khảo sát mức độ thiếu hụt tại UEF. Đề tài xem xét liệu một nguyên mẫu phần mềm có thể tổ chức câu hỏi, lưu câu trả lời và đưa phản hồi theo tiêu chí hay không.""")
setp(173, """Các công cụ tự động hóa tuyển dụng và luyện tập đặt ra câu hỏi về cách người dùng hiểu điểm số, cách dữ liệu được xử lý và điều gì xảy ra khi kết quả không phù hợp với trải nghiệm của họ. Nghiên cứu này không giả định mọi hệ thống đang bán trên thị trường có cùng cách làm. Thay vào đó, phần tổng quan đối chiếu một số nghiên cứu đã công bố với các lựa chọn kỹ thuật tìm thấy trong dự án, rồi xác định phần nào có thể kiểm chứng bằng hiện vật hiện có.""")
setp(174, """Đề tài xem xét khả năng tổ chức một chu trình luyện tập có tài liệu đầu vào, câu hỏi, câu trả lời và phản hồi theo tiêu chí. Phạm vi còn bao gồm cách các chức năng tuyển dụng và quản trị liên hệ với dữ liệu luyện tập. Mức độ cần thiết tại UEF, tác động tới kết quả học tập và khả năng áp dụng rộng chưa được khảo sát; các nội dung này không được dùng làm kết luận trong báo cáo.""")
setp(176, """Đề tài chọn UEF làm bối cảnh thiết kế vì sản phẩm hướng tới người học, nhà tuyển dụng và bộ phận quản trị trong một trường đại học. Báo cáo không có khảo sát nhu cầu của sinh viên hoặc nhà tuyển dụng tại UEF, nên không kết luận về mức độ cần thiết hay khả năng áp dụng thực tế. Các tên Interview AI Coach và UEF Coach AI xuất hiện trong kho mã hoặc giao diện do người dùng cung cấp.""")
setp(177, """Kho mã hiện có ứng dụng Flutter, hai cổng React/Vite, một nhánh Cloudflare Worker/D1/KV/Queue được tài liệu dự án gắn với các ứng dụng, và một nhánh NestJS/PostgreSQL/BullMQ/FastAPI dùng riêng cho phát triển/tham chiếu. Đây là mô tả hiện vật và tài liệu, không phải so sánh hiệu năng hay xác nhận hạ tầng từ xa. Hợp đồng API trong packages/contracts có server localhost:3000, trong khi wiki mô tả Worker là API của các ứng dụng; sự khác biệt này được phân tích như hai nhánh, không gộp thành một hệ thống.""")
setp(180, "Nghiên cứu cơ sở lý thuyết, phân tích và mô tả một hệ thống phần mềm đa nền tảng hỗ trợ người học luyện tập phỏng vấn và thuyết trình có tích hợp các cơ chế AI. Báo cáo đối chiếu thiết kế với mã nguồn và hồ sơ kiểm thử đã lưu; không xem các hồ sơ đó là phép đo hiệu quả học tập hoặc chất lượng tuyển dụng.")
setp(183, "– Mục tiêu 2 (Phân tích nghiệp vụ): mô tả có hệ thống các nhóm chức năng và tác nhân được tìm thấy trong mã nguồn, đồng thời ghi rõ phần nào mới có tài liệu hoặc ảnh minh họa.")
setp(184, "– Mục tiêu 3 (Kiến trúc và hiện thực): phân tích cấu trúc Flutter, hai cổng React/Vite và hai nhánh máy chủ trong kho; ghi rõ thông tin deployment theo tài liệu dự án, tách khỏi lần kiểm chứng trực tiếp của báo cáo.")
setp(185, "– Mục tiêu 4 (Tích hợp AI): mô tả cơ chế OCR/camera trên thiết bị, rubric và đối chiếu CV; xác định điều kiện consent/provider và ranh giới giữa Worker với nhánh NestJS/FastAPI.")
setp(186, "– Mục tiêu 5 (Kiểm thử và đánh giá): đối chiếu hồ sơ kiểm thử có ngày, mô tả phạm vi môi trường, xác định ca bị chặn và nêu những đánh giá chưa có dữ liệu để kết luận.")
setp(195, """Phạm vi nghiên cứu là quy trình luyện tập phỏng vấn/thuyết trình và các thành phần phần mềm liên quan trong kho Interview AI Coach / UEF Coach AI. Nhóm rà soát mã nguồn và tài liệu dự án ngày 20/11/2026; snapshot gần nhất có mã commit a60c4f9 ngày 12/11/2026, bên cạnh các thay đổi cục bộ đang có trong kho. Kết quả kiểm thử được lấy từ hồ sơ ngày 18/10/2026, không được xem là chạy trên snapshot tháng 11. Ảnh giao diện trong hai thư mục do người dùng cung cấp được dùng để minh họa một số màn hình; chúng không xác nhận môi trường, tài khoản, dữ liệu hay trạng thái dịch vụ. Báo cáo không có khảo sát người học, phỏng vấn chuyên gia, nghiên cứu đối chứng, đo độ chính xác mô hình, hoặc kiểm thử tải. Phạm vi nghiệp vụ gồm người học trên ứng dụng Flutter, nhà tuyển dụng trên cổng web và quản trị viên trên cổng web.""")
setp(197, """Nghiên cứu sử dụng bốn cách tiếp cận: (1) đọc tài liệu khoa học và văn bản pháp quy để xác lập ranh giới diễn giải; (2) rà soát mã nguồn, cấu hình, migration và hợp đồng API để mô tả thiết kế; (3) đối chiếu bộ ca kiểm thử và báo cáo đã lưu với tài liệu kiểm thử, ghi rõ ngày và môi trường; (4) xem ảnh giao diện để minh họa bố cục. Mỗi nhận định được phân biệt là mô tả mã nguồn, kết quả kiểm thử đã lưu, ảnh minh họa, hoặc đề xuất. Không coi ảnh giao diện là phép đo vận hành; cũng không suy rộng kết quả kiểm thử tự động sang hiệu quả học tập hay chất lượng tuyển dụng.""")
setp(198, "Bảng 1.1 trình bày các mức chứng cứ dùng trong báo cáo. Các mốc thời gian được gắn với từng loại bằng chứng để tránh nhập chung kết quả của những phiên bản khác nhau.")
setp(202, """Đóng góp của đề tài được giới hạn ở thiết kế và hiện thực phần mềm có thể đối chiếu với mã nguồn: các bước luyện tập, vai trò, xử lý tài liệu, rubric, điều kiện gửi dữ liệu tới provider và cơ chế dự phòng. Hồ sơ kiểm thử cung cấp một số bằng chứng chức năng trong môi trường được ghi nhận. Báo cáo chưa chứng minh tác động học tập, độ giá trị của thang điểm, mức công bằng, sự tuân thủ toàn diện hay khả năng chịu tải.""")
setp(203, "Báo cáo gồm Chương 1 về bối cảnh, mục tiêu và phương pháp; Chương 2 về cơ sở lý thuyết, nghiên cứu liên quan và công nghệ; Chương 3 về tác nhân, yêu cầu và đặc tả nghiệp vụ; Chương 4 về kiến trúc, dữ liệu, API và bảo mật; Chương 5 về hiện thực các phân hệ và xử lý AI; Chương 6 về hồ sơ kiểm thử, giới hạn và kế hoạch đánh giá; Chương 7 thảo luận kết quả, điều kiện áp dụng và hướng nghiên cứu. Sau đó là kết luận, kiến nghị, tài liệu tham khảo và phụ lục ca kiểm thử.")

# Updated legal and research framing.
setp(215, """Nghiên cứu về phỏng vấn tự động cho thấy phản ứng của ứng viên phụ thuộc vào mức độ rủi ro của quyết định, cảm nhận công bằng, mức độ minh bạch và khả năng kiểm soát quy trình. Langer, König và Papathanasiou (2019) khảo sát thực nghiệm trong bối cảnh phỏng vấn tự động có mức hệ quả khác nhau; kết quả gợi ý rằng cảm nhận về sự hiện diện xã hội và công bằng có liên quan đến mức chấp nhận. Không nên suy rộng nghiên cứu này thành kết luận rằng mọi hình thức AI phỏng vấn đều bị từ chối. Vì vậy, đề tài giới hạn định vị sản phẩm ở hỗ trợ tự luyện và không đề xuất dùng điểm số làm quyết định tuyển dụng.""")
setp(216, """NIST AI RMF 1.0 và Hồ sơ AI tạo sinh (NIST, 2023, 2024), cùng hướng dẫn UNESCO (Miao & Holmes, 2023), đề xuất nhận diện, đo lường và quản trị rủi ro, đồng thời nhấn mạnh vai trò con người và việc bảo vệ dữ liệu người học. Tại Việt Nam, mốc pháp lý cần đối chiếu cho thời điểm nghiên cứu gồm Luật Bảo vệ dữ liệu cá nhân số 91/2025/QH15 và Nghị định 356/2025/NĐ-CP (hiệu lực từ 01/01/2026), Luật Trí tuệ nhân tạo số 134/2025/QH15 (hiệu lực từ 01/03/2026), cùng Nghị định 142/2026/NĐ-CP (hiệu lực từ 01/05/2026). Việc mã nguồn có cơ chế đồng ý, giới hạn truy cập hay xóa dữ liệu không tự nó chứng minh tuân thủ pháp luật. Báo cáo chỉ mô tả các kiểm soát kỹ thuật đã tìm thấy; chưa thực hiện đánh giá pháp lý hoặc kiểm toán tuân thủ.""")
setp(173, """Một số nghiên cứu và khuyến nghị chuyên môn đặt ra câu hỏi về độ tin cậy của suy luận cảm xúc từ khuôn mặt, về công bằng trong các công cụ tuyển dụng thuật toán và về cách hệ thống tự động ảnh hưởng đến ứng viên (Barrett et al., 2019; Raghavan et al., 2020; Langer et al., 2019). Các kết quả này không đồng nghĩa mọi sản phẩm trên thị trường đều có cùng cách xử lý. Với đề tài này, hệ thống được định vị là công cụ luyện tập; báo cáo không đề xuất dùng đầu ra của mô hình để tự động sàng lọc ứng viên.""")
setp(188, "Để dẫn dắt quá trình thiết kế và đánh giá, nghiên cứu đặt ra bốn câu hỏi trọng tâm sau:")
setp(208, """Trong nghiên cứu tuyển dụng, phỏng vấn có cấu trúc chuẩn hóa câu hỏi theo yêu cầu công việc và sử dụng tiêu chí đánh giá nhất quán. Các tổng quan cho thấy cấu trúc hóa có liên quan đến độ giá trị và độ tin cậy của phỏng vấn, dù kết quả phụ thuộc thiết kế và bối cảnh (Huffcutt & Arthur, 1994; Levashina et al., 2014). Với công cụ luyện tập, điều này gợi ý nên giúp người học xem lại từng tiêu chí và căn cứ phản hồi. Nó không chứng minh rubric của phần mềm này đã có độ giá trị dự báo.""")
setp(230, "Hai cổng web Nhà tuyển dụng (apps/recruiter-web) và Quản trị viên (apps/admin-web) được tổ chức như không gian làm việc có bảng, bộ lọc, hộp thoại và hội thoại. React, TypeScript và Vite được dùng trong mã nguồn; mức độ cải thiện hiệu năng hoặc năng suất phát triển chưa được đo trong nghiên cứu.")
setp(223, "Bảng 2.2 được lập từ các tệp manifest, cấu hình và mã nguồn trong kho tại thời điểm rà soát 20/11/2026. Đây là kiểm kê tĩnh; không đồng nghĩa mọi thành phần đã được phát hành hoặc xác minh trên môi trường từ xa.")
setp(228, """Ở lớp thị giác, mã ứng dụng sử dụng ML Kit để phát hiện khuôn mặt và ước lượng hướng đầu, cùng mô hình TFLite lượng tử hóa để phân loại các mẫu biểu cảm. Đây là tín hiệu kỹ thuật phục vụ phản hồi luyện tập, không phải phép đo cảm xúc, sự tự tin hay năng lực. Xử lý tại thiết bị có thể giảm nhu cầu truyền hình ảnh thô, nhưng báo cáo không kiểm tra toàn bộ lưu lượng của mọi cấu hình và thiết bị; không thể từ lựa chọn kiến trúc này kết luận rủi ro riêng tư đã bị loại bỏ. Độ ổn định và sai số giữa điều kiện ánh sáng, thiết bị và nhóm người dùng chưa được đánh giá.""")
setp(232, """Mã nguồn có một nhánh API dựa trên Cloudflare Workers/Hono, sử dụng D1, KV, Queues và Durable Objects; tài liệu dự án mô tả nhánh này phục vụ ứng dụng di động và các cổng web. Do báo cáo không kiểm tra trực tiếp dịch vụ từ xa, các mô tả về deployment được xem là thông tin trong tài liệu/cấu hình, không phải xác nhận trạng thái production. Cấu hình serverless có thể phù hợp với nguyên mẫu cần giảm phần việc tự quản trị máy chủ, nhưng chi phí thực tế, độ trễ và khả năng chịu tải chưa được đo.""")
setp(234, """Trong cùng kho mã có nhánh NestJS/Prisma/PostgreSQL cùng tiến trình BullMQ/Redis và dịch vụ FastAPI cho các điểm nối AI nghiên cứu. Wiki phân biệt nhánh này với Worker được mô tả là đường dùng bởi ứng dụng, nên báo cáo xem NestJS như môi trường local/song song, không suy ra các provider learned hoặc quy trình training đã chạy trên Worker. Khả năng dùng chung hợp đồng hoặc client không chứng minh dữ liệu được đồng bộ giữa hai backend. Những điểm nối ở nhánh NestJS được trình bày để phân tích kiến trúc và hướng phát triển, không gắn nhãn production.""")

# Chapter 3: feature descriptions are explicitly code-derived; selected images
# illustrate blank or non-identifying UI states only.
setp(237, "Hệ thống trong kho mã được tổ chức quanh ba nhóm tác nhân: người học, nhà tuyển dụng và quản trị viên. Các phân hệ dùng chung một số dịch vụ và mô hình dữ liệu; mô tả dưới đây phản ánh cấu trúc mã nguồn, không xác nhận rằng mọi luồng đã được vận hành hoặc nghiệm thu trên môi trường từ xa.")
setp(238, """Phân hệ Người học trên Flutter có các chức năng được mô tả trong mã nguồn gồm tài liệu luyện tập, phiên phỏng vấn/thuyết trình, phản hồi theo rubric, cơ hội việc làm, đối chiếu CV, hồ sơ và hộp thư. Một số chức năng phụ thuộc quyền thiết bị, dữ liệu đầu vào hoặc dịch vụ bên ngoài. Việc có thành phần giao diện hoặc API không đồng nghĩa mọi trường hợp sử dụng đã được kiểm thử.""")
setp(239, """Phân hệ Nhà tuyển dụng tổ chức các màn hình tài khoản, quản lý tin tuyển dụng, xem hồ sơ ứng tuyển và trao đổi với người học. Mã nguồn mô tả các bước kích hoạt tài khoản và xác minh tổ chức trước một số thao tác. Báo cáo không thực hiện đăng ký hoặc thay đổi hồ sơ doanh nghiệp thật để kiểm chứng luồng này.""")
setp(240, """Phân hệ Quản trị viên có các màn hình quản lý người học, tổ chức, tài khoản tuyển dụng, tin tuyển dụng, báo cáo và thiết lập. Các quyền truy cập được mô tả trong mã API và giao diện. Báo cáo không dùng dữ liệu production để tạo, duyệt, xóa hoặc xuất hồ sơ.""")
setp(242, "Bảng 3.1–3.4 là kiểm kê theo mã nguồn và tài liệu dự án. Ảnh giao diện được dùng ở một số dòng để giúp nhận diện màn hình; ảnh chụp không chứng minh trạng thái API, dữ liệu thật hay việc luồng đã hoàn tất.")
setp(244, "Nguồn: Mã nguồn apps/learner/lib và apps/mobile-edge-api/src; ảnh giao diện do người dùng cung cấp, xem là minh họa.")
setp(246, "Nguồn: Mã nguồn apps/recruiter-web/src; ảnh giao diện do người dùng cung cấp, xem là minh họa.")
setp(248, "Nguồn: Mã nguồn apps/admin-web/src; ảnh giao diện do người dùng cung cấp, xem là minh họa.")
setp(250, "Nguồn: Mã nguồn, cấu hình Wrangler và docs/wiki/architecture.md; các trạng thái triển khai chưa được xác minh trực tiếp.")
setp(252, "Các luồng dưới đây được mô tả từ cấu trúc giao diện, mã nguồn và tài liệu dự án. Ba ảnh ứng dụng di động được giữ lại chỉ thể hiện màn hình đăng nhập, danh sách việc làm và hộp thư trống; các ảnh này không xác nhận đăng nhập, kết quả chấm điểm, ứng tuyển hay trao đổi với nhà tuyển dụng.")
setp(254, "Mã giao diện AuthGate điều hướng đến màn hình đăng nhập/đăng ký khi chưa có phiên hợp lệ. Phần xử lý xác thực trong mã dùng quy trình Challenge–Response thay vì gửi mật khẩu gốc theo nội dung tài liệu kỹ thuật của dự án. Hình 3.1 chỉ minh họa bố cục màn hình đăng nhập; không có dữ liệu người dùng trong ảnh được giữ lại.")
setp(258, "Sau xác thực, mã giao diện có các màn hình Trang chủ và Bảng xếp hạng để điều hướng tới hoạt động luyện tập và các chức năng khác. Báo cáo không giữ ảnh có tên, email hoặc số liệu của tài khoản; vì vậy phần này chỉ mô tả vai trò của các màn hình theo mã nguồn, không trình bày bảng xếp hạng hoặc KPI người dùng.")
setp(263, """Mã giao diện PracticeTab hỗ trợ chọn chế độ Phỏng vấn hoặc Thuyết trình và lựa chọn tài liệu PDF. Mã xử lý tài liệu ưu tiên đọc lớp văn bản có sẵn; với tài liệu scan, ứng dụng có nhánh OCR trên thiết bị. Các giới hạn kích thước và số trang được quy định trong mã. Hồ sơ kiểm thử ngày 18/10/2026 ghi nhận OCR nhận dạng được văn bản trên thiết bị trong môi trường cô lập; việc truyền, lưu hoặc xóa CV trên môi trường production không được xác minh trong nghiên cứu này.""")
setp(267, "Mã PracticeSetupSheet cho phép cấu hình chế độ, ngôn ngữ, số câu hỏi và thời lượng theo các lựa chọn trong ứng dụng. Sau đó ứng dụng tạo hoặc tải bộ câu hỏi theo API và theo dõi trạng thái tác vụ. Mã cũng có màn hình kiểm tra quyền camera/micro và phương án trả lời bằng văn bản khi nhận dạng lời nói không sẵn sàng.")
setp(268, """Mã phòng luyện tập tích hợp camera và plugin nhận dạng lời nói của hệ điều hành. Trong hồ sơ Android ngày 18/10, camera sẵn sàng và xử lý 20 khung hình; quyền micro và plugin được khởi tạo. Hồ sơ không ghi nhận bản chép lời, vì vậy không thể kết luận về độ chính xác STT hoặc chất lượng phản hồi nói. Việc phân loại biểu cảm trong mã không được diễn giải thành cảm xúc hay phẩm chất người học.""")
setp(273, """Theo mã nguồn, sau khi phiên kết thúc, câu trả lời và dữ liệu tổng hợp được gửi qua các API tương ứng để tạo kết quả đánh giá. Rubric có các tiêu chí nội dung và nhóm tín hiệu trình bày; tỷ trọng có thể co giãn khi thiếu tín hiệu. Không sử dụng điểm số từ ảnh hoặc hồ sơ không rõ nguồn trong bản báo cáo. Hồ sơ kiểm thử ngày 18/10 chỉ ghi nhận câu trả lời nhập bằng bàn phím được lưu và phiên hoàn tất; chưa có bằng chứng kiểm định chất lượng điểm rubric bằng đánh giá của chuyên gia hoặc người học.""")
setp(278, """Mã OpportunitiesTab hiển thị danh sách việc làm, chức năng lọc/tìm kiếm và các hành động có liên quan đến đối chiếu CV hoặc ứng tuyển. Hình 3.2 là ảnh danh sách trống/không định danh do người dùng cung cấp. Điểm phù hợp nếu được hiển thị là kết quả của quy tắc khớp từ khóa trong mã, không phải xác suất trúng tuyển; các điểm mẫu từ ảnh không được dùng làm kết quả nghiên cứu.""")
setp(282, "Mã nguồn có các thao tác gửi đơn và kiểm tra trạng thái ứng tuyển, đồng thời có hàm đối chiếu CV theo kỹ năng và từ khóa ngữ cảnh. Cách khớp này có thể bỏ sót từ đồng nghĩa và phụ thuộc chất lượng văn bản CV; chưa có tập dữ liệu gán nhãn để đánh giá precision, recall hoặc ảnh hưởng đến cơ hội của các nhóm ứng viên.")
setp(287, """Mã InboxTab tổ chức hộp thư theo các cuộc hội thoại và có các thành phần hiển thị tin nhắn/đính kèm. Hình 3.3 chỉ cho thấy trạng thái hộp thư trống, không có tên hoặc nội dung trò chuyện. Hồ sơ kiểm thử ngày 18/10 có các ca kiểm tra API và quyền truy cập; ảnh giao diện không được dùng làm chứng cứ cho tin nhắn thực hoặc đồng bộ WebSocket.""")
setp(291, """Mã ProfileTab có các khu vực hồ sơ, ngôn ngữ, tài liệu và cài đặt riêng tư/đồng ý. Tài liệu dự án mô tả việc lưu phiên bản đồng ý và dùng trạng thái này để giới hạn một số tác vụ. Báo cáo không đưa ra số lượng công tắc hoặc trạng thái mặc định từ ảnh không còn trong phụ lục, và chưa thực hiện đánh giá pháp lý về cách triển khai các cơ chế này.""")

# Rewrite recruiter/admin UI narratives: retain feature design, remove fabricated
# account activity, personal data, live metrics and production assertions.
setp(296, "Mã giao diện Recruiter Web có các khu vực tổng quan, tin tuyển dụng, tìm ứng viên, hộp thư và cài đặt. Các ảnh trong mục này chỉ minh họa một số màn hình trống; không dùng để xác nhận kết nối WebSocket hay dữ liệu vận hành.")
setp(297, "Mã nguồn mô tả quy trình đăng ký nhà tuyển dụng với trạng thái chờ kích hoạt và màn hình đăng nhập. Hình 3.4 chỉ là trang đăng nhập trống; báo cáo không tạo tài khoản doanh nghiệp hoặc gọi API trên môi trường production để xác nhận quy trình.")
setp(304, "Mã giao diện tổng quan có các thành phần thống kê, hoạt động tuyển dụng và thông báo. Các số liệu trên giao diện phụ thuộc dữ liệu trả về từ API, nên không được trích làm kết quả trong báo cáo này. Việc kết nối thời gian thực cần được kiểm tra riêng bằng nhật ký hoặc phép thử có thể tái lập.")
setp(311, "Mã Opportunities cho phép tạo, sửa, lọc và thay đổi trạng thái tin tuyển dụng; một số thao tác phụ thuộc quyền và trạng thái tổ chức. Hình 3.5 minh họa bảng danh sách tin ở trạng thái giao diện. Hình 3.6 minh họa biểu mẫu tạo tin; không có dữ liệu doanh nghiệp hoặc tin thật được giữ trong các ảnh.")
setp(318, "Mã Inbox có giao diện hội thoại hai cột và các hành động gửi tin/đính kèm; khả năng thực tế phụ thuộc API và quyền truy cập. Báo cáo không lưu ảnh chứa tên, email hay nội dung hội thoại, và không khẳng định tin nhắn đã được gửi hoặc nhận trên production.")
setp(326, "Cổng Quản trị trong mã nguồn có các khu vực quản lý người học, nhà tuyển dụng, tổ chức, tin tuyển dụng, báo cáo và thiết lập. Mọi mô tả ở mục này phản ánh chức năng được tìm thấy trong mã, không phải kiểm chứng trên tài khoản quản trị thật.")
setp(327, "Mã giao diện AdminAuth có màn hình đăng nhập và kiểm soát vai trò quản trị ở các API tương ứng. Hình 3.7 là ảnh đăng nhập trống do người dùng cung cấp; không có tài khoản hoặc dữ liệu cá nhân trong ảnh.")
setp(330, "Các màn hình Dashboard, người học và bảng xếp hạng trong mã trình bày số liệu được lấy từ API và hỗ trợ lọc/tra cứu. Do không xác minh dữ liệu production và không giữ ảnh có thông tin định danh, báo cáo không công bố số người học, điểm trung bình, lượt đánh giá hoặc xu hướng hoạt động.")
setp(340, "Mã nguồn quản trị có các luồng kiểm duyệt tài khoản tuyển dụng, xác minh tổ chức và duyệt tin. Các hành động này có thể thay đổi dữ liệu và không được thực hiện trong phạm vi rà soát; chúng được mô tả như chức năng thiết kế, không phải kết quả nghiệm thu.")
setp(353, "Các khu vực báo cáo, nhật ký thao tác, quản trị AI/dữ liệu và cài đặt được thể hiện trong mã giao diện và API. Chưa có dữ liệu đã kiểm chứng để báo cáo số lượt AI, chi phí, độ trễ hoặc hoạt động người dùng; các chỉ số đó cần được thu thập từ môi trường kiểm thử được phê duyệt và có nhật ký nguồn.")
setp(364, """Các yêu cầu phi chức năng được rà soát ở mức thiết kế và mã nguồn, gồm phân quyền, kiểm soát đồng ý, xử lý lỗi, đồng bộ dữ liệu và khả năng sử dụng khi một số quyền thiết bị không sẵn sàng. Những yêu cầu như bảo mật toàn hệ thống, độ sẵn sàng, hiệu năng và tuân thủ pháp luật cần phép thử hoặc đánh giá chuyên biệt; không thể kết luận chỉ từ việc có mã xử lý tương ứng.""")
setp(365, "Chương 3 ghi nhận các nhóm chức năng tìm thấy trong mã và một số ảnh giao diện minh họa. Đây không phải tuyên bố kiểm kê hoàn tất 100% hay xác nhận tất cả chức năng đã vận hành. Chương 4 trình bày kiến trúc và lược đồ theo những cấu hình có thể đối chiếu trong kho mã.")

# Architecture, API and security wording.
setp(368, """Kho mã có hai nhánh máy chủ cần được phân biệt. Nhánh Worker/Hono cùng các cổng web và ứng dụng Flutter được mô tả trong tài liệu dự án là nhánh triển khai biên. Nhánh NestJS/Prisma/PostgreSQL/BullMQ/FastAPI đi cùng cấu hình Docker cục bộ và được xem là nhánh tham chiếu. Báo cáo rà soát mã và tài liệu tại snapshot a60c4f9 cùng thay đổi cục bộ; không đăng nhập hay thay đổi tài nguyên của bất kỳ môi trường từ xa nào. Vì vậy, dùng cụm “nhánh được tài liệu mô tả là triển khai” thay cho xác nhận trạng thái dịch vụ.""")
setp(369, "Hình 4.1 là sơ đồ cấu trúc được tổng hợp từ cấu hình và mã nguồn. Sơ đồ không đo chi phí, độ trễ hoặc độ sẵn sàng. Nhánh Worker dùng các thành phần managed; nhánh tham chiếu dùng dịch vụ trong Docker Compose, vì vậy yêu cầu vận hành và các đánh đổi cần được đánh giá theo mục tiêu triển khai cụ thể.")
setp(372, "Nguồn: Tổng hợp từ wrangler.jsonc, mã ứng dụng và docs/wiki/architecture.md; rà soát tĩnh ngày 20/11/2026.")
setp(374, "Nguồn: Đối chiếu mã nguồn và docs/wiki/architecture.md; commit a60c4f9 ngày 12/11/2026.")
setp(377, """Rà soát 9 migration SQL trong nhánh D1 tìm thấy 28 câu lệnh CREATE TABLE; đây là phép đếm theo các tệp migration hiện có, không phải thống kê bảng đang tồn tại trên dịch vụ từ xa. Mã truy vấn có nhiều điều kiện owner_id và kiểm tra vai trò, nhưng báo cáo không thực hiện kiểm toán toàn bộ đường dẫn để kết luận rằng mọi tài nguyên đều được bảo vệ.""")
setp(380, "Nguồn: Kiểm kê tĩnh 9 migration trong apps/mobile-edge-api/migrations/ (20/11/2026).")
setp(382, "Nguồn: Đếm cấu trúc migration trong kho mã ngày 20/11/2026; không truy vấn D1 từ xa.")
setp(384, "4.3. Giao diện lập trình ứng dụng và phạm vi hợp đồng OpenAPI")
setp(385, """Mã Worker tổ chức API theo xác thực, hồ sơ, tài liệu, luyện tập, cơ hội, recruiter, admin, messaging và đồng bộ. Hợp đồng packages/contracts/openapi/openapi.yaml có 74 thao tác nhưng khai báo server localhost:3000/api/v1, thuộc ranh giới tích hợp NestJS. Không dùng con số này như tổng route Worker. Wiki ghi client dùng /realtime/poll; hợp đồng OpenAPI có /realtime/stream. Bảng 4.4 kiểm kê operation của hợp đồng và giữ riêng bảng ánh xạ với API Worker vì chưa có bản đối chiếu route–schema đầy đủ.""")
setp(392, """Các loại job gồm tạo câu hỏi, chấm phiên, so khớp CV và xử lý media. Cấu hình apps/mobile-edge-api/wrangler.jsonc khai báo max_batch_size bằng 5, max_batch_timeout 5 giây và max_retries bằng 2. Khi xử lý thất bại, mã cập nhật trạng thái bản ghi đích và ghi telemetry để giao diện có thể cho phép thử lại. Đây là đặc tả trong cấu hình/mã; báo cáo không đo thời gian thực hiện Queue trên môi trường từ xa. Nhánh NestJS dùng BullMQ/Redis riêng, không dùng chung hàng đợi hay dữ liệu với Worker.""")
setp(393, """Mã Worker có D1 event log, Durable Object WebSocket, vé kết nối ngắn hạn và endpoint polling theo cursor. Tuy nhiên, wiki hiện hành ghi các ứng dụng dùng /api/v1/realtime/poll để lấy sự kiện; chưa có bằng chứng trong báo cáo rằng client production đang dùng WebSocket. Vì vậy WebSocket được xem là thành phần có trong mã, polling là đường client được tài liệu mô tả. Sự kiện được ràng buộc theo người dùng và cần được đọc lại qua API dữ liệu chuẩn. Cấu hình cũng khai báo Cron dọn dữ liệu theo lịch; chưa có số liệu về độ trễ đồng bộ hoặc độ đầy đủ của event trong điều kiện mạng yếu.""")
setp(386, "Bảng 4.3. Các miền API và cơ chế xác thực được mô tả trong mã nguồn")
setp(387, "Nguồn: Đọc tĩnh apps/mobile-edge-api/src và hợp đồng OpenAPI (20/11/2026); không phải kiểm thử trực tiếp dịch vụ.")
setp(388, "Để tránh đưa dữ liệu mẫu có thể nhận diện cá nhân vào báo cáo, không chèn payload JSON. Ở mức khái quát, luồng xác thực yêu cầu tạo thử thách trước khi gửi bằng chứng đăng nhập; luồng kết quả ghi nhận trạng thái phiên, câu trả lời và phần phản hồi theo quyền truy cập.")
setp(389, "Mô tả luồng dữ liệu ở mức khái quát (không chứa dữ liệu tài khoản).")
setp(395, """Mã nguồn triển khai xác thực Challenge–Response; tài liệu dự án mô tả phía máy khách tạo verifier và gửi bằng chứng HMAC theo thử thách. Đây là mô tả thuật toán trong mã, không phải kết quả kiểm toán mật mã. Các lựa chọn như tham số PBKDF2, hạn dùng token và kiểm soát lỗi cần được rà soát cùng cấu hình triển khai và mô hình đe dọa trước khi sử dụng với dữ liệu thật.""")
setp(396, "Mã quản lý phiên có cơ chế refresh và thu hồi phiên; các chi tiết về thời hạn và cách lưu được kiểm tra ở mã nguồn. Báo cáo không thực hiện kiểm thử xâm nhập, đánh giá cấu hình secrets, hay xác minh rằng mọi phiên và token của dịch vụ từ xa tuân theo cấu hình này.")

# Replace raw JSON table and route-count table with safer descriptive content.
DOC.tables[11].cell(0, 0).text = "Luồng API (mô tả): máy khách yêu cầu challenge, nhận mã thử thách và gửi bằng chứng xác thực. Khi hoàn tất phiên luyện, máy khách gửi câu trả lời và trạng thái cần thiết; máy chủ xử lý theo quyền và trạng thái consent. Không đính kèm email, điểm số hay payload của tài khoản thật. Nguồn: mô tả từ apps/mobile-edge-api/src; cần đối chiếu với kiểm thử có thể tái lập trước khi nghiệm thu."

route_table = DOC.tables[10]
route_table.cell(0, 1).text = "Số lượng"
for r in route_table.rows[1:]:
    r.cells[1].text = "Không thống kê"

# Chapter 5: keep implementation details while distinguishing code from evidence.
setp(405, "Kho mã được tổ chức theo pnpm workspace với các thư mục ứng dụng, thư viện dùng chung, dịch vụ và cấu hình hạ tầng. Bản rà soát phân biệt apps/mobile-edge-api với nhánh apps/api, apps/worker và services/ai-model; sự cùng tồn tại trong một monorepo không có nghĩa hai nhánh đang chạy đồng thời.")
setp(406, "Các gói dùng chung tập trung thành phần giao diện, từ điển ngôn ngữ và hợp đồng API. Đây là mô tả cấu trúc mã; mức độ tái sử dụng và tác động đến tốc độ phát triển chưa được đo trong đề tài.")
setp(408, "Mô-đun PDF nhận tệp CV hoặc tài liệu trình bày từ người học. Theo mã nguồn, ứng dụng đọc lớp văn bản của PDF trước; giới hạn kích thước được đặt trong mã. Việc xử lý dữ liệu trên thiết bị và bước tải/lưu phía máy chủ là hai giai đoạn khác nhau, cần được mô tả riêng trong chính sách sản phẩm.")
setp(409, """Trong mã ứng dụng, tài liệu scan có nhánh raster hóa và OCR trên thiết bị bằng ML Kit khi nền tảng hỗ trợ. Hồ sơ kiểm thử Android ngày 18/10/2026 ghi nhận văn bản được nhận dạng cục bộ và không có yêu cầu mạng trong thao tác đó. Kết quả này chỉ áp dụng cho kịch bản kiểm thử đã ghi nhận; chưa có bộ tài liệu đa dạng để ước lượng sai số OCR.""")
setp(415, "Mã xử lý tác vụ tạo câu hỏi kiểm tra cấu hình dịch vụ AI và trạng thái đồng ý trước khi thực hiện yêu cầu bên ngoài; nếu điều kiện không đạt, ứng dụng/Worker có nhánh xử lý cục bộ. Đây là mô tả luồng mã, không phải phép đo chất lượng câu hỏi hay bằng chứng rằng Gemini đã được gọi trong môi trường production.")
setp(416, "Mã gọi Gemini khai báo đầu ra cấu trúc và giới hạn thời gian chờ; cách gọi chỉ khả dụng khi có cấu hình cần thiết và đồng ý tương ứng. Báo cáo không gọi dịch vụ Gemini và không đánh giá nội dung trả về, chi phí hoặc độ trễ.")
setp(418, """Mã ứng dụng có mô-đun phân tích camera dùng ML Kit để phát hiện khuôn mặt và lấy một số đặc trưng hướng đầu. Những đặc trưng này phụ thuộc góc máy, ánh sáng và khả năng chạy trên thiết bị. Chúng không đo trực tiếp sự chú ý hoặc chất lượng giao tiếp. Hồ sơ thử nghiệm ghi nhận camera sẵn sàng và xử lý 20 khung hình trong một kịch bản; chưa có thử nghiệm đa thiết bị.""")
setp(419, "Mã TFLite đưa ảnh khuôn mặt đã chuẩn hóa vào bộ phân loại biểu cảm. Nhãn mô hình chỉ là đầu ra của bộ phân loại, không phải trạng thái cảm xúc đã được xác thực. Báo cáo không báo cáo độ chính xác của mô hình do không có tập kiểm định độc lập.")
setp(421, "Các điều kiện về đồng ý và chất lượng đầu vào trong mã được dùng để loại bỏ hoặc hạn chế một số tín hiệu. Chúng là biện pháp thiết kế; hiệu quả giảm sai lệch và mức độ phù hợp pháp lý chưa được kiểm định độc lập.")
setp(422, "Mã đọc kết quả nhận dạng lời nói do plugin/hệ điều hành cung cấp và có thể tính một số đặc trưng từ văn bản. Hồ sơ Android không có transcript nên phần nhận dạng giọng nói vẫn ở trạng thái chưa kiểm chứng; không báo cáo WPM, tỷ lệ từ đệm hoặc độ chính xác STT như kết quả thực nghiệm.")
setp(424, """Hàm scoreAnswers() trong mã Worker tổng hợp điểm rubric theo nhóm tiêu chí nội dung và tín hiệu trình bày. Cấu hình mặc định và công thức được trình bày như đặc tả thuật toán trong mã, không phải thang đo đã hiệu chuẩn. Giá trị của từng tiêu chí cần được kiểm chứng bằng ví dụ chuẩn và đánh giá độc lập trước khi sử dụng cho mục đích sàng lọc.""")
setp(425, "Các tín hiệu trình bày có thể bị loại khi thiếu dữ liệu hoặc thiếu consent; tỷ trọng còn lại được chuẩn hóa theo công thức trong mã. WPM tiếng Việt không được coi là chỉ báo chuẩn hóa trong phạm vi nghiên cứu này. Chưa có dữ liệu để kết luận cách phân bổ trọng số cải thiện độ công bằng hoặc độ chính xác.")
setp(428, "Hình 5.2 minh họa cơ chế tính trọng số từ cấu hình trong hàm scoreAnswers(). Đây là sơ đồ giải thích thuật toán, không phải kết quả của phiên người dùng hay trường hợp điểm số thực.")
setp(431, "Nguồn: Dựng từ logic trong apps/mobile-edge-api/src/jobs.ts; minh họa mã nguồn, không phải số liệu đo lường.")
setp(433, """Hàm matchCvText trong mã so sánh văn bản CV với kỹ năng bắt buộc, kỹ năng ưu tiên và từ khóa ngữ cảnh. Trọng số và ngưỡng là giá trị cấu hình có thể thay đổi; điểm số biểu thị mức trùng khớp từ vựng theo thuật toán, không phải xác suất được tuyển. Báo cáo không lấy điểm của hồ sơ cá nhân làm kết quả nghiên cứu.""")
setp(434, "Mã chuẩn hóa văn bản và tìm các từ khóa trong CV; một số trường hợp có thể không nhận ra từ đồng nghĩa, biến thể viết hoặc kỹ năng được mô tả gián tiếp. Mức độ phù hợp của các trọng số cần được đánh giá trên tập dữ liệu được phép sử dụng và có nhãn chuyên gia.")
setp(436, "Mã có thể trả kèm danh sách từ khóa khớp/chưa khớp và đoạn văn bản làm căn cứ. Cách giải thích này giúp người dùng xem lại phép khớp nhưng không loại bỏ rủi ro sai lệch do CV, tin tuyển dụng hoặc từ điển kỹ năng. Không nên dùng riêng điểm này làm quyết định loại ứng viên.")
setp(439, """Trong mã nguồn còn có xử lý ảnh đính kèm, kích hoạt nhà tuyển dụng, xuất dữ liệu nghiên cứu và tác vụ nền. Việc có route hoặc hàm xử lý không chứng minh tính năng đã được triển khai đúng cấu hình, an toàn hay được sử dụng. Các nội dung đó cần ca kiểm thử, kiểm tra phân quyền và đánh giá dữ liệu riêng trước khi nghiệm thu.""")
setp(440, """Wiki dự án và ghi chú phát hành nêu Worker cùng hai cổng web đã được triển khai ngày 17/10/2026; nhánh NestJS/PostgreSQL/BullMQ/FastAPI được tách cho môi trường local/song song. Báo cáo không truy cập dịch vụ từ xa để xác nhận trạng thái hiện tại, không kiểm tra bí mật Gemini và không tạo lưu lượng production. Vì vậy, deployment được trình bày như thông tin có trong hồ sơ dự án, còn tình trạng hoạt động ngày 20/11/2026 và việc Gemini có được bật hay không chưa được kiểm chứng trực tiếp. Chương 6 chỉ trình bày hồ sơ kiểm thử đã lưu và các giới hạn của hồ sơ đó.""")

# Chapter 6: replace unsupported November test claims with the actual dated record.
setp(442, "6.1. Nguồn chứng cứ, mốc mã nguồn và giới hạn tái lập")
setp(443, """Hồ sơ kiểm thử gần nhất được dùng trong báo cáo mang ngày 18/10/2026. Bộ system-test-cases.json có 55 ca, được đối chiếu với workbook system-test-report-Interview-updated.xlsx và docs/testing/android-device-acceptance.md. Mã nguồn có commit a60c4f9 ngày 12/11/2026; kho được rà soát ngày 20/11/2026 khi còn thay đổi cục bộ. Không có lần chạy kiểm thử nào trong báo cáo này trên snapshot tháng 11. Bộ hồ sơ tháng 10 vì vậy không được gán cho commit tháng 11. Môi trường ghi trong tài liệu là môi trường kiểm thử cô lập/mô phỏng cho Worker và các kịch bản ứng dụng; các ảnh tháng 11 chỉ là ảnh giao diện do người dùng cung cấp.""")
setp(444, "Trong phạm vi rà soát, không đăng nhập vào production, không tạo/xóa dữ liệu thật, không gọi dịch vụ AI trả phí và không dùng ADB để chụp bổ sung. Những giới hạn này giữ cho báo cáo dựa trên hiện vật đã có: log, workbook, mã và ảnh. Các khẳng định vượt quá những hiện vật đó được lược bỏ.")
setp(445, "6.2. Kết quả kiểm thử đã được ghi nhận")
setp(446, "Bảng 6.1 tóm tắt các nhóm bằng chứng theo nguồn và thời điểm. Ma trận 55 ca, gồm trạng thái và mô tả kết quả đã lưu, được đưa vào Phụ lục A. Các trạng thái phản ánh báo cáo ngày 18/10/2026, không phải một lần chạy mới.")
set_caption(P[447], "Tổng hợp nguồn kiểm chứng và kết quả được ghi nhận", reset=True)
set_source(P[448], "Nguồn: Hồ sơ kiểm thử ngày 18/10/2026 gồm ma trận ca, workbook tổng hợp và biên bản chấp nhận Android.")
setp(452, "6.3. Phân tích ca bị chặn và khoảng trống kiểm chứng")
setp(453, "Trong bộ hồ sơ 55 ca, 54 ca được ghi PASS, không có ca FAIL và một ca bị BLOCKED. Trạng thái BLOCKED cần được đọc như thiếu điều kiện để hoàn tất kịch bản, không phải bằng chứng về lỗi sản phẩm hay kết quả đạt.")
setp(454, "– MOB-SPEECH-01 bị BLOCKED vì hồ sơ Android không có bản chép lời để xác nhận đầu vào/đầu ra của nhận dạng lời nói. Do đó, báo cáo không đánh giá độ chính xác STT hoặc các chỉ số rút ra từ transcript.")
setp(455, "– Các bộ kiểm thử Worker, web và ứng dụng di động được ghi trong hồ sơ ngày 18/10; chúng không được chạy lại trên snapshot a60c4f9 ngày 12/11 hoặc các thay đổi cục bộ ngày 20/11. Không thể dùng các trạng thái cũ để mô tả chất lượng mã sau thời điểm đó.")
setp(456, "– Các ca dùng mock, Miniflare hoặc môi trường cô lập kiểm tra hành vi trong phạm vi giả lập đã cấu hình. Chúng không chứng minh tích hợp dịch vụ thật, chất lượng mô hình Gemini, hoạt động FCM, khả năng chịu tải hoặc quyền riêng tư của toàn bộ hạ tầng.")
setp(457, "6.4. Đối chiếu ảnh giao diện và kiểm thử thiết bị")
setp(458, """Ảnh giao diện trong hai thư mục nguồn được chụp ngày 20/11/2026 và do người dùng cung cấp. Bản báo cáo chỉ giữ ảnh không có tên, email, CV, nội dung trò chuyện hoặc số liệu người dùng; chúng minh họa màn hình đăng nhập, danh sách việc làm, hộp thư trống và một số biểu mẫu. Không suy ra từ ảnh rằng trang đang kết nối tới production. Hồ sơ Android riêng ngày 18/10 ghi nhận hai kiểm thử tích hợp đạt: OCR cục bộ nhận dạng văn bản không phát sinh yêu cầu mạng; camera sẵn sàng và xử lý 20 khung hình; quyền micro/plugin sẵn sàng; câu trả lời nhập bằng văn bản được lưu và phiên hoàn tất. Không có transcript nên kiểm thử speech vẫn bị chặn. Bảng 6.2 trình bày các giới hạn và chứng cứ cần bổ sung.""")
set_caption(P[459], "Các giới hạn đánh giá và chứng cứ cần thu thập tiếp")
set_source(P[460], "Nguồn: Tổng hợp từ hồ sơ kiểm thử ngày 18/10/2026, mã nguồn và tài liệu dự án.")
setp(461, "6.5. Các giới hạn của nghiên cứu và kế hoạch đánh giá tiếp theo")
setp(462, "Các giới hạn dưới đây xác định rõ phạm vi mà kết quả hiện tại chưa đủ để kết luận:")
setp(463, "– Giá trị của rubric: chưa có người học tham gia, chuyên gia chấm độc lập hoặc dữ liệu đối chiếu; chưa thể kết luận độ tin cậy, độ giá trị hay khả năng dự báo của điểm số.")
setp(464, "– Chất lượng Gemini: báo cáo không gọi API và không có tập đầu ra đã được gán nhãn; chất lượng sinh câu hỏi, chấm điểm, giải thích và chi phí chưa được đo.")
setp(465, "– Nhận dạng lời nói và tín hiệu camera: transcript thiếu trong hồ sơ thiết bị; chưa có đánh giá độ chính xác STT, độ ổn định đa thiết bị hoặc sai số giữa các điều kiện và nhóm người dùng.")
setp(466, "– Khả năng chịu tải: chưa có kiểm thử tải đồng thời, phép đo độ trễ hoặc quan sát tài nguyên đủ để báo cáo năng lực phục vụ.")
setp(467, "– Tích hợp thiết bị và thông báo đẩy: chưa có hồ sơ nghiệm thu phát hành iOS, FCM production hoặc kiểm tra nền đa thiết bị.")
setp(468, "– Quyền riêng tư, pháp luật và hợp đồng API: chưa có đánh giá tác động, kiểm toán bảo mật hoặc ý kiến pháp lý. OpenAPI có 74 operation ở nhánh NestJS, còn Worker có router riêng và chưa có bảng ánh xạ đầy đủ giữa hai bên. Cơ chế trong mã không thay thế đánh giá tuân thủ hay kiểm thử bảo mật.")
setp(469, "Những giới hạn này dẫn đến các đề xuất nghiên cứu và kiểm chứng trong Chương 7. Chúng không được khắc phục bằng cách suy diễn từ ảnh hoặc số liệu giao diện.")

# Chapter 7 and conclusion.
setp(472, "Bảng 7.1 đối chiếu từng câu hỏi nghiên cứu với những gì mã nguồn và hồ sơ kiểm thử cho phép khẳng định. Mức độ giải quyết được diễn đạt theo phạm vi chứng cứ, không theo mức độ hoàn thiện sản phẩm.")
setp(476, """Hai nhánh kiến trúc trong cùng kho tạo điều kiện so sánh các hướng triển khai, nhưng cũng làm tăng yêu cầu phân biệt cấu hình và tài liệu. Worker/D1 và NestJS/PostgreSQL không được xem như một hệ thống đang đồng thời vận hành. Kiến trúc managed có thể giảm việc tự quản trị máy chủ ở một số giai đoạn; chi phí thực tế, độ tin cậy và khả năng mở rộng vẫn phải được đo theo lưu lượng và cấu hình cụ thể. Xử lý trên thiết bị có thể hạn chế truyền một số dữ liệu, nhưng cần rà soát toàn bộ đường đi dữ liệu trước khi đưa ra cam kết quyền riêng tư.""")
setp(477, "Một việc kỹ thuật nên ưu tiên là duy trì sự nhất quán giữa hợp đồng API, route thực tế và kiểm thử. Báo cáo ghi nhận OpenAPI có 74 thao tác theo kiểm kê tĩnh; không đếm tổng số route Worker và không kết luận chênh lệch giữa hai tập hợp. Bước tiếp theo là tạo quy trình kiểm tra tự động từ một danh mục route đã chuẩn hóa.")
setp(479, "Trong môi trường đào tạo, một công cụ tự luyện có thể hỗ trợ người học lặp lại câu trả lời và xem phản hồi có cấu trúc. Việc triển khai tại UEF cần có mục đích sử dụng rõ, hướng dẫn rằng điểm số chỉ mang tính tham khảo, lựa chọn không tham gia, đầu mối hỗ trợ và quy trình bảo vệ dữ liệu. Cổng tuyển dụng và quản trị cần được đánh giá riêng về quyền, nội dung hiển thị và trách nhiệm của người vận hành. Báo cáo chưa đánh giá tính khả thi triển khai trên diện rộng.")
setp(480, "Trước khi mở rộng cần: hoàn tất rà soát pháp lý và quyền riêng tư; kiểm thử bảo mật và phân quyền; đánh giá OCR, STT và rubric bằng dữ liệu phù hợp; kiểm tra khả năng chịu tải; và thống nhất quy trình lưu trữ, xóa, xuất dữ liệu cùng trách nhiệm xử lý của nhà cung cấp. Việc lựa chọn dịch vụ AI hoặc lưu trữ cần dựa trên dự toán thực tế và chính sách được phê duyệt.")
setp(482, """Rủi ro chính gồm đầu ra AI sai hoặc thiếu căn cứ; điểm số/khớp từ khóa bị hiểu nhầm thành kết luận về con người; chất lượng nhận dạng thay đổi theo thiết bị và điều kiện; và rò rỉ dữ liệu qua cấu hình hoặc nhà cung cấp. Tài liệu về quản trị AI và tuyển dụng thuật toán đề xuất đánh giá các rủi ro này theo bối cảnh thay vì xem một biện pháp kỹ thuật là đủ (NIST, 2023, 2024; Miao & Holmes, 2023; Raghavan et al., 2020). Cơ chế đồng ý và xử lý cục bộ trong mã là điểm cần rà soát, không phải bảo đảm rằng rủi ro đã được loại bỏ. Không dùng biểu cảm khuôn mặt để suy luận cảm xúc hoặc phẩm chất.""")
setp(483, """Các bước nghiên cứu tiếp theo nên bắt đầu bằng quy trình được nhà trường phê duyệt: xin ý kiến đạo đức và đồng ý tham gia; xác định câu hỏi, tiêu chí và cỡ mẫu trước khi tuyển người; so sánh phản hồi hệ thống với đánh giá mù của chuyên gia; đo độ nhất quán giữa người chấm và mối liên hệ với thước đo đã chọn; kiểm tra khác biệt giữa nhóm khi đủ cơ sở và bảo vệ dữ liệu; công bố dữ liệu thiếu, lỗi và điều kiện thử nghiệm. Chỉ sau đó mới có thể bàn về hiệu quả học tập hoặc hiệu chuẩn rubric.""")
setp(486, """Đề tài đã phân tích cơ sở lý thuyết, mô tả yêu cầu và rà soát mã nguồn của Interview AI Coach / UEF Coach AI. Kết quả hiện có phù hợp để báo cáo về thiết kế và hiện thực một nguyên mẫu phần mềm đa phân hệ. Các kết luận về tác động học tập, độ chính xác chấm điểm hoặc mức sẵn sàng vận hành thực tế cần được để ngỏ cho đến khi có dữ liệu kiểm chứng tương ứng. Những kết quả chính gồm:""")
setp(487, "– Tổng hợp cơ sở lý thuyết về phỏng vấn có cấu trúc, phản hồi, giới hạn của suy luận từ biểu cảm và quản trị rủi ro AI; cập nhật phần đối chiếu pháp lý theo văn bản có hiệu lực tại năm 2026.")
setp(488, "– Mô tả hai nhánh máy chủ trong kho mã, kiểm kê 9 migration và 28 bảng tạo bởi migration D1, cùng các phân hệ Flutter, Recruiter Web và Admin Web. Đây là kết quả rà soát tĩnh; không xác nhận dịch vụ production hoặc số người dùng.")
setp(489, "– Phân tích các cơ chế xử lý PDF/OCR, rubric, đối chiếu CV, đồng ý dữ liệu và dự phòng trong mã nguồn. Báo cáo nêu rõ các phần chưa có kiểm định chất lượng hoặc đánh giá tuân thủ độc lập.")
setp(490, "– Đối chiếu hồ sơ kiểm thử ngày 18/10/2026 gồm 55 ca (54 PASS, 0 FAIL, 1 BLOCKED) và hai kiểm thử tích hợp Android được ghi nhận. Hồ sơ có trước commit a60c4f9 ngày 12/11/2026; không gán kết quả này cho snapshot sau đó. Chưa có thử nghiệm người dùng, đánh giá tâm trắc, kiểm thử tải hoặc xác minh trực tiếp môi trường từ xa.")
setp(492, "Các kiến nghị sau được rút ra từ giới hạn đã ghi nhận:")
setp(493, "– Kỹ thuật phần mềm: bổ sung quy trình kiểm thử có thể tái lập trên snapshot phát hành; đồng bộ hợp đồng API với route; rà soát phân quyền, lỗi và xử lý dữ liệu bằng kiểm thử bảo mật.")
setp(494, "– AI và dữ liệu: lập tập đánh giá có nguồn gốc và nhãn phù hợp; đo riêng OCR, STT, câu hỏi và rubric; chỉ bật dịch vụ AI sau khi có chính sách consent, giới hạn chi phí và giám sát được phê duyệt.")
setp(495, "– Thực nghiệm giáo dục: xây dựng đề cương nghiên cứu, xin phê duyệt đạo đức và đồng ý tham gia; so sánh với người chấm độc lập trước khi kết luận về hiệu quả học tập hoặc giá trị của điểm số.")
setp(496, "– Triển khai tại trường: hoàn tất rà soát pháp lý và quyền riêng tư theo văn bản hiện hành; xác định rõ vai trò quản trị dữ liệu, thời hạn lưu/xóa, quy trình phản hồi sự cố và điều kiện phát hành ứng dụng.")

# Remove obsolete exact route counts from surviving prose and apply current laws.
for para in list(DOC.paragraphs):
    if para._p.xpath(".//a:blip") or para._p.xpath(".//w:instrText"):
        continue
    if "Nghị định số 13/2023/NĐ-CP" in para.text or "Nghị định 13/2023/NĐ-CP" in para.text:
        para.text = para.text.replace("Nghị định số 13/2023/NĐ-CP", "Luật Bảo vệ dữ liệu cá nhân số 91/2025/QH15 và Nghị định 356/2025/NĐ-CP").replace("Nghị định 13/2023/NĐ-CP", "Luật Bảo vệ dữ liệu cá nhân số 91/2025/QH15 và Nghị định 356/2025/NĐ-CP")
    if "95 tuyến Worker" in para.text or "95 tuyến API" in para.text or "95 tuyến" in para.text:
        para.text = re.sub(r"95 tuyến(?: API| Worker)?", "các tuyến API", para.text)
    if "doanda22.workers.dev" in para.text:
        para.text = re.sub(r"https://interview-mobile-edge-api\.doanda22\.workers\.dev/api/v1", "các API dưới tiền tố /api/v1", para.text)
    if "20/11/2026" in para.text and "kiểm thử" in para.text.lower() and "18/10/2026" not in para.text:
        # Targeted later paragraphs already carry a careful date/source boundary.
        pass

# Screenshot evidence cells: only cite images that remain in the report.
for ti in [4, 5, 6]:
    t = DOC.tables[ti]
    for row in t.rows[1:]:
        row.cells[-2].text = "Mã nguồn"
for row in DOC.tables[4].rows[1:]:
    code = row.cells[0].text
    evidence = {"MB-01": "Hình 3.1", "MB-10": "Hình 3.2", "MB-11": "Hình 3.3"}
    if code in evidence:
        row.cells[-2].text = evidence[code] + " (ảnh giao diện minh họa)"
for row in DOC.tables[5].rows[1:]:
    code = row.cells[0].text
    evidence = {"RW-01": "Hình 3.4 (đăng nhập)", "RW-03": "Hình 3.5–3.6 (danh sách/biểu mẫu)"}
    if code in evidence:
        row.cells[-2].text = evidence[code]
for row in DOC.tables[6].rows[1:]:
    if row.cells[0].text == "AW-01":
        row.cells[-2].text = "Hình 3.7 (đăng nhập)"

# Keep the study table's author-date citations current and fully referenced.
for row in DOC.tables[2].rows:
    for cell in row.cells:
        cell.text = cell.text.replace("Langer et al., 2019, 2020", "Langer et al., 2019")
        cell.text = cell.text.replace("NĐ 13/2023/NĐ-CP", "Luật 91/2025/QH15; Nghị định 356/2025/NĐ-CP; Luật 134/2025/QH15; Nghị định 142/2026/NĐ-CP")
DOC.tables[2].cell(3, 4).text = "Định vị là công cụ luyện tập; mã có xử lý một số tín hiệu camera trên thiết bị và cơ chế đồng ý. Cần kiểm tra toàn bộ luồng dữ liệu trước khi khẳng định hình ảnh không rời thiết bị."
DOC.tables[2].cell(4, 4).text = "Mã có các phiên bản consent, hàm redactExternalText, ai_runs và luồng NDJSON; chưa kiểm tra việc áp dụng trên môi trường từ xa hoặc đánh giá tuân thủ."

# Evidence labels used in the feature inventories refer to source/test state,
# not to a production deployment claim.
evidence = DOC.tables[1]
evidence.cell(1, 1).text = "Có dấu vết mã nguồn"
evidence.cell(1, 2).text = "Đường dẫn mã, cấu hình hoặc giao diện có thể rà soát tĩnh; không tự chứng minh runtime."
evidence.cell(1, 3).text = "Ví dụ: các miền API, thành phần Flutter/Web và migration được tìm thấy trong kho."
evidence.cell(2, 1).text = "Có hồ sơ kiểm thử ghi nhận"
evidence.cell(2, 2).text = "Có ca kiểm thử/log đã lưu, kèm ngày và môi trường; không suy rộng sang phiên bản sau hoặc production."
evidence.cell(2, 3).text = "Ví dụ: ma trận ngày 18/10/2026 và hai kiểm thử tích hợp Android được ghi nhận."
evidence.cell(3, 1).text = "Có điều kiện / chưa xác minh"
evidence.cell(3, 2).text = "Phụ thuộc cấu hình/quyền, chỉ có ảnh/tài liệu, hoặc là nhánh tham chiếu chưa kiểm tra runtime."
evidence.cell(3, 3).text = "Ví dụ: Gemini/FCM, ảnh giao diện do người dùng cung cấp, nhánh NestJS/FastAPI."
evidence.cell(4, 1).text = "Đề xuất / chưa hiện thực"
evidence.cell(4, 2).text = "Nội dung nghiên cứu tương lai, chưa có mã hoặc chưa có chứng cứ triển khai."
evidence.cell(4, 3).text = "Ví dụ: hiệu chuẩn WPM tiếng Việt và đánh giá tâm trắc với người tham gia."

tech = DOC.tables[3]
tech.cell(12, 0).text = "Backend biên theo tài liệu"
tech.cell(12, 3).text = "API theo các miền nghiệp vụ, middleware RBAC, xử lý Queue và Cron; số route không thống kê."
tech.cell(13, 0).text = "CSDL và lưu trữ biên theo cấu hình"
tech.cell(8, 6).text = "(A)/(C)"
tech.cell(14, 6).text = "(A)/(C)"
tech.cell(15, 3).text = "Backend tham chiếu trong cấu hình Docker Compose; tách khỏi nhánh D1 trong kho, chưa xác minh runtime."
tech.cell(17, 6).text = "(A)/(B)/(C)"

background = DOC.tables[7]
background.cell(7, 2).text = "REST API NestJS 11, 26 Prisma models, Redis/BullMQ worker, MinIO và dịch vụ Python FastAPI/scikit-learn trong nhánh tham chiếu. Cấu hình tách khỏi nhánh D1; runtime chưa xác minh."
background.cell(5, 4).text = "(A)/(C)"
DOC.tables[4].cell(12, 6).text = "(A)/(C)"
architecture = DOC.tables[8]
architecture.cell(6, 1).text = "(A) Mã/cấu hình đã rà soát; tài liệu dự án mô tả nhánh này là deployment, chưa xác minh từ xa."
architecture.cell(6, 2).text = "(C) Nhánh cục bộ/tham chiếu trong kho; chưa xác minh runtime."

# Architecture table: separate documented deployment branch from live proof.
t = DOC.tables[8]
t.cell(0, 1).text = "Nhánh Worker được mô tả trong tài liệu dự án (chưa xác minh từ xa)"
t.cell(0, 2).text = "Nhánh song song cục bộ/tham chiếu"
for r in t.rows[1:]:
    for c in r.cells:
        c.text = c.text.replace("95 tuyến API", "các tuyến API")
        c.text = c.text.replace("74 thao tác OpenAPI", "hợp đồng OpenAPI")

# Replace table 6.1 (test evidence summary) and table 6.2 (limitations/actions).
def replace_table(table, data, widths):
    new = DOC.add_table(rows=0, cols=len(data[0]))
    new.style = table.style
    for row_data in data:
        row = new.add_row()
        for ci, value in enumerate(row_data):
            row.cells[ci].text = value
            row.cells[ci].vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.CENTER
    table._tbl.addprevious(new._tbl)
    table._element.getparent().remove(table._element)
    for col, width in zip(new.columns, widths):
        col.width = Inches(width)
    for row in new.rows:
        for cell in row.cells:
            cell.vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.TOP
            for para in cell.paragraphs:
                para.paragraph_format.space_after = Pt(1)
                for run in para.runs:
                    run.font.name = "Times New Roman"
                    run._element.get_or_add_rPr().rFonts.set(qn("w:eastAsia"), "Times New Roman")
                    run.font.size = Pt(9.5)
    hdr = new.rows[0]._tr.get_or_add_trPr()
    repeat = OxmlElement("w:tblHeader")
    repeat.set(qn("w:val"), "true")
    hdr.append(repeat)
    return new


replace_table(DOC.tables[12], [
    ["Nguồn và thời điểm", "Phạm vi / kết quả ghi nhận", "Giới hạn"],
    ["Ma trận ca (18/10/2026)", "55 ca: 54 PASS, 0 FAIL, 1 BLOCKED, 0 NOT RUN. Trạng thái từng ca ở Phụ lục A.", "Không chạy trên snapshot tháng 11."],
    ["Worker/API và web/app (18/10/2026)", "Hồ sơ ghi các luồng xác thực, quyền, consent, queue, API và kiểm thử giao diện trong môi trường cô lập.", "Không xác minh Worker/D1 từ xa, dữ liệu production hoặc mọi trình duyệt."],
    ["Android (18/10/2026)", "OCR cục bộ nhận dạng văn bản; camera sẵn sàng và xử lý 20 khung hình; câu trả lời nhập tay được lưu, phiên hoàn tất.", "Không có transcript; MOB-SPEECH-01 BLOCKED; một kịch bản thiết bị."],
    ["Ảnh giao diện (20/11/2026)", "Ảnh người dùng cung cấp minh họa một số màn hình.", "Không chứng minh tài khoản, kết nối hoặc dữ liệu vận hành."],
    ["Rà soát mã (20/11/2026)", "Mô tả cấu trúc mã; commit a60c4f9 ngày 12/11 cùng thay đổi cục bộ.", "Không chạy lại test hoặc kiểm tra dịch vụ từ xa."],
], [1.65, 2.85, 1.8])
replace_table(DOC.tables[13], [
    ["Khoảng trống", "Bằng chứng hiện có", "Đánh giá tiếp theo"],
    ["Giá trị rubric", "Chưa có người tham gia hoặc chấm độc lập.", "Đề cương được phê duyệt; chấm mù theo tiêu chí; đo độ nhất quán và giá trị."],
    ["Chất lượng Gemini", "Không có lần gọi API hoặc đầu ra gán nhãn.", "Đánh giá trong môi trường cô lập; ghi prompt, consent, lỗi, chi phí và thời gian."],
    ["STT / tín hiệu thiết bị", "Không có transcript; một kịch bản Android.", "Đối chiếu transcript chuẩn và thử nhiều thiết bị/điều kiện."],
    ["Công bằng / riêng tư", "Có một số cơ chế trong mã; chưa audit.", "Rà soát tác động, luồng dữ liệu, đồng ý/xóa, bảo mật và pháp lý."],
    ["Hiệu năng / phát hành", "Chưa có load test, iOS hoặc hồ sơ FCM production.", "Đặt ngưỡng rồi đo tải, độ trễ và lỗi trên môi trường được phê duyệt."],
], [1.55, 2.25, 2.5])

# Replace RQ matrix with defensible, bounded answers.
replace_table(DOC.tables[14], [
    ["Câu hỏi nghiên cứu", "Kết quả trong mã / tài liệu", "Kết luận trong phạm vi báo cáo"],
    ["RQ1: kiến trúc", "Hai nhánh máy chủ và ba phân hệ; 9 migration, 28 CREATE TABLE.", "Mô tả được thiết kế; chưa đo chi phí, độ trễ, tải hay trạng thái dịch vụ."],
    ["RQ2: AI / dự phòng", "Mã có xử lý cục bộ và nhánh gọi dịch vụ ngoài theo điều kiện.", "Mô tả được luồng; chưa đánh giá chất lượng Gemini hoặc STT."],
    ["RQ3: rubric / CV", "Mã có tiêu chí rubric, co giãn tín hiệu và khớp từ khóa.", "Giải thích được thuật toán; chưa chứng minh độ giá trị, công bằng hoặc dự báo."],
    ["RQ4: kiểm chứng", "Hồ sơ 18/10 ghi 55 ca (54 PASS, 1 BLOCKED) và hai kiểm thử Android.", "Chỉ kết luận trong phạm vi hồ sơ; không gán cho snapshot sau."],
], [1.55, 2.45, 2.3])

# Keep a small, explicit source list with current Vietnamese legal instruments.
# The same bibliography paragraphs are reused, avoiding stale law as current law.
refs = [
    "I. Văn bản pháp quy và khung quản trị",
    "Quốc hội (2025). Luật Bảo vệ dữ liệu cá nhân số 91/2025/QH15. Hiệu lực 01/01/2026. https://vanban.chinhphu.vn/?docid=214590&pageid=27160&typegroupid=3",
    "Chính phủ (2025). Nghị định số 356/2025/NĐ-CP quy định chi tiết một số điều và biện pháp thi hành Luật Bảo vệ dữ liệu cá nhân. Hiệu lực 01/01/2026. https://vanban.chinhphu.vn/?classid=1&docid=216387&pageid=27160",
    "Quốc hội (2025). Luật Trí tuệ nhân tạo số 134/2025/QH15. Hiệu lực 01/03/2026. https://vanban.chinhphu.vn/?docid=216334&pageid=27160&typegroupid=3",
    "Chính phủ (2026). Nghị định số 142/2026/NĐ-CP quy định chi tiết và hướng dẫn thi hành Luật Trí tuệ nhân tạo. Hiệu lực 01/05/2026. https://vanban.chinhphu.vn/?docid=218029&orggroupid=2&pageid=27160",
    "National Institute of Standards and Technology (2023). Artificial Intelligence Risk Management Framework (AI RMF 1.0), NIST AI 100-1. https://doi.org/10.6028/NIST.AI.100-1",
    "National Institute of Standards and Technology (2024). Artificial Intelligence Risk Management Framework: Generative Artificial Intelligence Profile, NIST AI 600-1. https://doi.org/10.6028/NIST.AI.600-1",
    "Miao, F., & Holmes, W. (2023). Guidance for generative AI in education and research. UNESCO. https://doi.org/10.54675/EWZM9535",
    "II. Bài báo khoa học",
    "Barrett, L. F., Adolphs, R., Marsella, S., Martinez, A. M., & Pollak, S. D. (2019). Emotional Expressions Reconsidered: Challenges to Inferring Emotion From Human Facial Movements. Psychological Science in the Public Interest, 20(1), 1–68. https://doi.org/10.1177/1529100619832930",
    "Hattie, J., & Timperley, H. (2007). The Power of Feedback. Review of Educational Research, 77(1), 81–112. https://doi.org/10.3102/003465430298487",
    "Huffcutt, A. I., & Arthur, W., Jr. (1994). Hunter and Hunter (1984) revisited: Interview validity for entry-level jobs. Journal of Applied Psychology, 79(2), 184–190. https://doi.org/10.1037/0021-9010.79.2.184",
    "Hoque, M. E., Courgeon, M., Martin, J.-C., Mutlu, B., & Picard, R. W. (2013). MACH: My Automated Conversation coacH. Proceedings of the 2013 ACM International Joint Conference on Pervasive and Ubiquitous Computing, 697–706. https://doi.org/10.1145/2493432.2493502",
    "Langer, M., König, C. J., & Papathanasiou, M. (2019). Highly automated job interviews: Acceptance under the influence of stakes. International Journal of Selection and Assessment, 27(3), 217–234. https://doi.org/10.1111/ijsa.12246",
    "Levashina, J., Hartwell, C. J., Morgeson, F. P., & Campion, M. A. (2014). The structured employment interview: Narrative and quantitative review of the research literature. Personnel Psychology, 67(1), 241–293. https://doi.org/10.1111/peps.12052",
    "Raghavan, M., Barocas, S., Kleinberg, J., & Levy, K. (2020). Mitigating Bias in Algorithmic Hiring: Evaluating Claims and Practices. Proceedings of the ACM Conference on Fairness, Accountability, and Transparency, 469–481. https://doi.org/10.1145/3351095.3372828",
    "III. Tài liệu kỹ thuật",
    "Cloudflare. Workers, D1, KV, Queues and Durable Objects documentation. https://developers.cloudflare.com/ (truy cập 20/11/2026).",
    "Flutter. Flutter and Dart documentation. https://docs.flutter.dev/ (truy cập 20/11/2026).",
    "Google AI for Developers. Gemini API structured output documentation. https://ai.google.dev/gemini-api/docs/structured-output (truy cập 20/11/2026).",
]
for i, text in enumerate(refs):
    idx = 499 + i
    if idx < len(P):
        P[idx].text = text
# Blank any remaining legacy references without disturbing the following content.
for i in range(499 + len(refs), min(518, len(P))):
    if P[i].style.name == "Normal":
        P[i].text = ""

# Add evidence-backed detail inside the main chapters before the appendices.
add_report_expansion(DOC)

# Append a de-identified case matrix for the dated test record.
cases = json.loads(TESTS.read_text(encoding="utf-8"))
assert len(cases) == 55, len(cases)
appendix = DOC.add_paragraph("PHỤ LỤC A. DANH MỤC CA KIỂM THỬ ĐƯỢC GHI NHẬN", style="Heading 1")
appendix.paragraph_format.page_break_before = True
DOC.add_paragraph("Nguồn: docs/testing/system-test-cases.json; đối chiếu workbook system-test-report-Interview-updated.xlsx và docs/testing/android-device-acceptance.md. Ngày ghi nhận 18/10/2026. Ca BLOCKED chưa hoàn tất và không được tính là đạt. Ma trận là hồ sơ đã lưu, không phải lần chạy mới trên mã tháng 11.", style="Normal")
tab = DOC.add_table(rows=1, cols=3)
tab.style = "Table Grid"
headers = ["Mã ca", "Phạm vi", "Kết quả ghi nhận"]
for j, h in enumerate(headers):
    tab.cell(0, j).text = h
    tab.cell(0, j).vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.CENTER
trPr = tab.rows[0]._tr.get_or_add_trPr()
repeat = OxmlElement("w:tblHeader")
repeat.set(qn("w:val"), "true")
trPr.append(repeat)

def compact(s: str, limit: int = 170) -> str:
    s = re.sub(r"\s+", " ", s or "").strip()
    return s if len(s) <= limit else s[:limit - 1].rsplit(" ", 1)[0] + "…"

for c in cases:
    row = tab.add_row()
    row.cells[0].text = f"{c.get('id','')}\n{c.get('status','')}"
    row.cells[1].text = compact(c.get("feature", ""), 100)
    expected = compact(c.get("expected", ""), 95)
    actual = compact(c.get("actual", ""), 155)
    status = c.get("status", "")
    error = compact(c.get("error", ""), 80)
    outcome = f"Kỳ vọng: {expected}\nGhi nhận ({status}): {actual}"
    if error:
        outcome += f"\nGhi chú: {error}"
    row.cells[2].text = outcome
    for cell in row.cells:
        cell.vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.TOP
    row._tr.get_or_add_trPr().append(OxmlElement("w:cantSplit"))

# Append reusable, explicitly unfilled research forms. These support future
# evidence collection; they are not presented as completed study results.
appendix_b = DOC.add_paragraph("PHỤ LỤC B. BIỂU MẪU TÁI LẬP VÀ ĐÁNH GIÁ NGHIÊN CỨU", style="Heading 1")
appendix_b.paragraph_format.page_break_before = True
DOC.add_paragraph(
    "Các biểu mẫu dưới đây dành cho những đợt kiểm chứng tiếp theo. Ô trống hoặc hướng dẫn điền không đại diện cho dữ liệu đã thu thập. Trước khi áp dụng với người tham gia hoặc dữ liệu thật, nhóm cần hoàn thiện protocol, consent, quyền truy cập và quy trình lưu trữ theo yêu cầu của đơn vị phụ trách.",
    style="Normal",
)

def add_appendix_table(title: str, headers: list[str], rows: list[list[str]], widths: list[float]) -> None:
    DOC.add_paragraph(title, style="Heading 2")
    table = DOC.add_table(rows=1, cols=len(headers))
    table.style = "Table Grid"
    for j, heading in enumerate(headers):
        table.cell(0, j).text = heading
        table.cell(0, j).vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.CENTER
    header_props = table.rows[0]._tr.get_or_add_trPr()
    header_repeat = OxmlElement("w:tblHeader")
    header_repeat.set(qn("w:val"), "true")
    header_props.append(header_repeat)
    for values in rows:
        row = table.add_row()
        row._tr.get_or_add_trPr().append(OxmlElement("w:cantSplit"))
        for j, value in enumerate(values):
            row.cells[j].text = value
            row.cells[j].vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.TOP
    for row in table.rows:
        for cell in row.cells:
            for para in cell.paragraphs:
                para.paragraph_format.space_after = Pt(1)
                para.paragraph_format.line_spacing = 1.0
                for run in para.runs:
                    run.font.name = "Times New Roman"
                    run._element.get_or_add_rPr().rFonts.set(qn("w:eastAsia"), "Times New Roman")
                    run.font.size = Pt(9)
    for col, width in zip(table.columns, widths):
        col.width = Inches(width)

add_appendix_table(
    "B.1. Manifest cho một lần kiểm thử hoặc đánh giá",
    ["Trường", "Giá trị cần ghi"],
    [
        ["Run ID / ngày giờ", "Mã duy nhất; ngày giờ bắt đầu và kết thúc, kèm múi giờ."],
        ["Mục tiêu / protocol", "Câu hỏi nghiên cứu, outcome chính, protocol và phiên bản đã duyệt."],
        ["Mã nguồn / trạng thái", "Commit, nhánh, trạng thái working tree; ghi thay đổi chưa commit."],
        ["Target / môi trường", "Worker hay NestJS; local/staging; region; biến cấu hình không nhạy cảm."],
        ["Schema / migration", "Migration head, phiên bản D1/Prisma và fixture database."],
        ["Ứng dụng / thiết bị", "Build ID, OS, model, locale, quyền camera/microphone cần thiết."],
        ["Provider / model", "Tên provider, model, prompt/schema version; mock hay dịch vụ thật."],
        ["Ca / mẫu dữ liệu", "Test IDs, fixture version, tiêu chí nhận vào và số mẫu hợp lệ."],
        ["Lệnh / công cụ", "Lệnh chạy, runtime, phiên bản công cụ và cấu hình timeout/retry."],
        ["Kết quả / ngoại lệ", "Summary, ca lỗi/bị bỏ, deviation so protocol và lý do."],
        ["Artifact / lưu trữ", "Đường dẫn nội bộ, quyền truy cập, hạn lưu và trạng thái khử định danh."],
        ["Người rà soát", "Người thực hiện, người rà kết quả và ngày xác nhận."],
    ],
    [1.55, 4.75],
)
DOC.add_paragraph(
    "Manifest không nên chứa secret, raw token, địa chỉ email, tên file CV hoặc transcript. Nếu một giá trị nhạy cảm cần thiết để tái lập, lưu trong kho hạn chế quyền và chỉ ghi mã tham chiếu vào bản báo cáo. Run thất bại vẫn giữ manifest với trạng thái FAILED/INVALID và lý do; không xóa run cũ khi chạy lại sau sửa lỗi.",
    style="Normal",
)

add_appendix_table(
    "B.2. Phiếu chấm chuyên gia cho một câu trả lời",
    ["Mục", "Hướng dẫn ghi nhận"],
    [
        ["Mã bài / câu", "Dùng mã pseudonymized; ghi mode, ngôn ngữ và mã câu hỏi."],
        ["Căn cứ quan sát", "Trích ngắn phần câu trả lời liên quan; không suy diễn ngoài dữ liệu."],
        ["Mức độ liên quan", "Chấm theo mô tả rubric đã duyệt; ghi lý do và mức chắc chắn."],
        ["Tính cụ thể", "Ghi ví dụ hành động/chi tiết có trong câu trả lời; tránh phán xét tính cách."],
        ["Cấu trúc", "Đánh dấu các thành phần quan sát được theo rubric; để thiếu nếu không đủ căn cứ."],
        ["Tính mạch lạc", "Ghi điểm chuyển ý, lặp ý hoặc chỗ không hiểu; không chấm accent như nội dung."],
        ["Phản hồi đề xuất", "Mỗi gợi ý phải liên hệ với một quan sát và có hành động người học thử được."],
        ["Thiếu dữ liệu", "Chọn nguyên nhân: không có transcript, audio lỗi, câu trả lời rỗng hoặc khác."],
        ["Điểm / độ tin cậy", "Ghi từng chiều riêng, thang điểm và mức tin cậy; không tự quy đổi điểm tổng."],
        ["Bất đồng / ghi chú", "Giữ điểm độc lập ban đầu; ghi câu hỏi cần hội ý sau khi chấm."],
    ],
    [1.55, 4.75],
)
DOC.add_paragraph(
    "Phiếu này là khung thu thập, không thay thế rubric đã được chuyên gia xây dựng và hiệu chuẩn. Trước khi chấm chính thức, nhóm cần định nghĩa anchor cho từng mức, thực hành trên ví dụ không thuộc tập đánh giá, thống nhất cách xử lý trường hợp không đủ căn cứ và lưu điểm độc lập trước hội ý. Có thể ẩn nguồn provider để giảm thiên kiến người chấm.",
    style="Normal",
)

add_appendix_table(
    "B.3. Checklist quan sát usability có thể dùng trong pilot",
    ["Bước", "Quan sát / tiêu chí ghi nhận", "Ghi chú"],
    [
        ["1. Giới thiệu", "Người tham gia hiểu đây là thử nghiệm; tự nguyện và có thể dừng.", ""],
        ["2. Chọn tài liệu", "Chọn đúng fixture; giải thích được nơi tệp được xử lý/tải lên.", ""],
        ["3. Consent", "Phân biệt luyện tập, provider ngoài và nghiên cứu; chọn/không chọn.", ""],
        ["4. Thiết lập", "Chọn mode, ngôn ngữ, thời lượng; hiểu ý nghĩa từng lựa chọn.", ""],
        ["5. Thiết bị", "Nhận biết quyền camera/microphone; có lối đi nhập văn bản.", ""],
        ["6. Trả lời", "Lưu, sửa, tiếp tục sau gián đoạn; phân biệt gửi và đã lưu.", ""],
        ["7. Kết quả", "Phân biệt điểm, dữ liệu thiếu, gợi ý và trạng thái chờ/lỗi.", ""],
        ["8. Chia sẻ", "Hiểu trường hồ sơ nào hiển thị với recruiter và cách thu hồi.", ""],
        ["9. Hoàn tất", "Biết cách tải dữ liệu, xóa hoặc liên hệ đầu mối hỗ trợ.", ""],
        ["10. Debrief", "Ghi câu hỏi mở trung tính; không gợi ý câu trả lời mong muốn.", ""],
    ],
    [0.8, 3.9, 1.6],
)
DOC.add_paragraph(
    "Người quan sát nên ghi hoàn tất/không hoàn tất, số lần trợ giúp, lỗi thao tác, thời gian theo định nghĩa protocol và câu nói nguyên văn chỉ khi đã được phép. Không ghi nhận định như “người dùng thích” nếu chỉ quan sát họ bấm qua màn hình. Bảng checklist cần được thử nghiệm trước trên một phiên giả lập để bảo đảm mỗi tiêu chí có thể quan sát nhất quán.",
    style="Normal",
)

add_appendix_table(
    "B.4. Nhật ký sai lệch protocol và lỗi dữ liệu",
    ["Mã", "Thời điểm / giai đoạn", "Mô tả trung tính", "Ảnh hưởng / xử lý"],
    [
        ["DEV-01", "", "", ""],
        ["DEV-02", "", "", ""],
        ["DEV-03", "", "", ""],
        ["DEV-04", "", "", ""],
        ["DEV-05", "", "", ""],
        ["DEV-06", "", "", ""],
    ],
    [0.7, 1.25, 2.45, 1.9],
)
DOC.add_paragraph(
    "Mỗi dòng cần ghi sự kiện quan sát được, không phán đoán nguyên nhân khi chưa xác minh. Phân loại có thể gồm protocol deviation, dữ liệu thiếu, lỗi ứng dụng, lỗi thiết bị, lỗi provider, lỗi chấm hoặc vấn đề quyền riêng tư. Nếu có nguy cơ dữ liệu nhạy cảm bị lộ, xử lý theo quy trình sự cố riêng; không đưa nội dung nhạy cảm vào báo cáo rộng. Hội đồng/đơn vị phụ trách nghiên cứu quyết định việc giữ, loại hoặc phân tích riêng mẫu bị ảnh hưởng.",
    style="Normal",
)

# Apply template page geometry and consistent body typography.
for sec in DOC.sections:
    sec.page_width = Cm(21)
    sec.page_height = Cm(29.7)
    sec.left_margin = Cm(2.5)
    sec.right_margin = Cm(2.0)
    sec.top_margin = Cm(2.0)
    sec.bottom_margin = Cm(2.0)
    sectPr = sec._sectPr
    pgb = sectPr.find(qn("w:pgBorders"))
    if pgb is not None:
        pgb.set(qn("w:display"), "allPages")

for style_name in ["Normal", "Body Text"]:
    try:
        style = DOC.styles[style_name]
        style.font.name = "Times New Roman"
        style._element.rPr.rFonts.set(qn("w:eastAsia"), "Times New Roman")
        style.font.size = Pt(13)
    except KeyError:
        pass
for row in tab.rows:
    for cell in row.cells:
        for para in cell.paragraphs:
            para.paragraph_format.space_after = Pt(1)
            for run in para.runs:
                run.font.name = "Times New Roman"
                run._element.get_or_add_rPr().rFonts.set(qn("w:eastAsia"), "Times New Roman")
                run.font.size = Pt(8.5)
for col, width in zip(tab.columns, [Inches(0.95), Inches(1.4), Inches(4.15)]):
    col.width = width

# Keep bibliography items intact across page breaks and avoid an otherwise
# blank trailing page caused by Word's required paragraph after the final table.
in_references = False
for para in DOC.paragraphs:
    if para.text.strip() == "TÀI LIỆU THAM KHẢO":
        in_references = True
    elif para.text.startswith("PHỤ LỤC A."):
        in_references = False
    if in_references:
        para.paragraph_format.keep_together = True
        if para.text.startswith(("I.", "II.", "III.")):
            para.paragraph_format.keep_with_next = True
last_para = DOC.paragraphs[-1]
last_para.paragraph_format.space_before = Pt(0)
last_para.paragraph_format.space_after = Pt(0)
last_para.paragraph_format.line_spacing = Pt(1)
for run in last_para.runs:
    run.font.size = Pt(1)

# Legal and citation references are kept as author-date citations in the body;
# replace stale numeric label for the superseded decree in the bibliography.
DOC.core_properties.title = "Báo cáo tổng kết đề tài khoa học và công nghệ cấp trường – bản mở rộng"
DOC.core_properties.subject = "Nghiên cứu và xây dựng hệ thống hỗ trợ luyện tập phỏng vấn có tích hợp trí tuệ nhân tạo"
DOC.core_properties.author = "Dương Anh Đoàn"
DOC.core_properties.keywords = "UEF; Interview AI Coach; luyện tập phỏng vấn; nghiên cứu khoa học"
DOC.save(OUT)


def prune_unreferenced_media(path: Path) -> None:
    """Drop orphan image relationships/binaries (including removed PII screenshots)."""
    temp = path.with_suffix(".clean.docx")
    with zipfile.ZipFile(path, "r") as zin, zipfile.ZipFile(temp, "w", zipfile.ZIP_DEFLATED) as zout:
        names = set(zin.namelist())
        rels_to_remove = set()
        media_targets = set()
        for rel_name in [n for n in names if n.endswith(".rels") and "/_rels/" in n]:
            rel_data = zin.read(rel_name)
            try:
                from lxml import etree
                root = etree.fromstring(rel_data)
            except Exception:
                continue
            rel_folder = PurePosixPath(rel_name).parent
            # The owner part is the filename before /_rels/.
            owner_path = str(rel_folder.parent / PurePosixPath(rel_name).name[:-5])
            owner_xml = zin.read(owner_path) if owner_path in names else b""
            used_ids = set(re.findall(rb"(?:r:embed|r:id|r:link)=\"([^\"]+)\"", owner_xml))
            for rel in list(root):
                target = rel.get("Target", "")
                rid = rel.get("Id", "").encode()
                if "/media/" in target or target.startswith("media/"):
                    target_path = (PurePosixPath(owner_path).parent / target).as_posix()
                    if rid not in used_ids:
                        root.remove(rel)
                        rels_to_remove.add((rel_name, etree.tostring(root, xml_declaration=True, encoding="UTF-8", standalone=True)))
        removed_files = set()
        # Resolve remaining image relationships after relationship pruning.
        for rel_name in [n for n in names if n.endswith(".rels") and "/_rels/" in n]:
            rel_data = zin.read(rel_name)
            try:
                from lxml import etree
                root = etree.fromstring(rel_data)
            except Exception:
                continue
            rel_folder = PurePosixPath(rel_name).parent
            owner_path = str(rel_folder.parent / PurePosixPath(rel_name).name[:-5])
            owner_xml = zin.read(owner_path) if owner_path in names else b""
            used_ids = set(re.findall(rb"(?:r:embed|r:id|r:link)=\"([^\"]+)\"", owner_xml))
            for rel in root:
                target = rel.get("Target", "")
                if "/media/" in target or target.startswith("media/"):
                    if rel.get("Id", "").encode() in used_ids:
                        media_targets.add((PurePosixPath(owner_path).parent / target).as_posix())
        for n in names:
            if n.startswith("word/media/") and n not in media_targets:
                removed_files.add(n)
        rel_replacements = {name: data for name, data in rels_to_remove}
        for n in zin.namelist():
            if n in removed_files:
                continue
            data = rel_replacements.get(n, zin.read(n))
            zout.writestr(n, data)
    temp.replace(path)


prune_unreferenced_media(OUT)
print(OUT)
print("test_cases", len(cases))
print("retained_screenshots", len(safe_images), "plus cover logo and technical diagrams")
