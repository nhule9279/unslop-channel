# Unslop: Kiểm tra kênh AI

[English](../../README.md)

[![npm version](https://img.shields.io/npm/v/unslop-channel?style=flat-square)](https://www.npmjs.com/package/unslop-channel) [![npm downloads](https://img.shields.io/npm/dm/unslop-channel?style=flat-square)](https://www.npmjs.com/package/unslop-channel) [![CI](https://img.shields.io/github/actions/workflow/status/udify-hq/unslop-channel/ci.yml?branch=main&style=flat-square&label=CI)](https://github.com/udify-hq/unslop-channel/actions/workflows/ci.yml) [![license](https://img.shields.io/badge/license-Apache--2.0-blue?style=flat-square)](../../LICENSE) [![unslop-channel MCP server – quality and maintenance score on Glama](https://glama.ai/mcp/servers/udify-hq/unslop-channel/badges/score.svg)](https://glama.ai/mcp/servers/udify-hq/unslop-channel)

**Phát hiện những thứ có thể khiến kênh YouTube faceless hoặc kênh có dùng AI bị tắt kiếm tiền, trước khi bạn đăng video.**

[![Hai báo cáo HTML của Unslop cho hai kênh hư cấu, đặt cạnh nhau: bên trái là Needs fixing · 1 high risk, 3 low risk, Fix first: mass-production patterns, 4 trong 5 quy tắc đã đo báo lỗi, kèm việc cần sửa đầu tiên và các video liên quan; bên phải là No flags trên 5 quy tắc đã đo, không có gì cần sửa trước. Mỗi báo cáo liệt kê từng quy tắc và cho biết hiệu chỉnh ủng hộ quy tắc đó đến đâu](https://raw.githubusercontent.com/udify-hq/unslop-channel/main/assets/hero.png)](#bạn-nhận-được-gì)

Dành cho kênh faceless, kênh dùng avatar AI, và cả những nhà sáng tạo lên hình nhưng dùng AI để viết kịch bản, làm hình ảnh hoặc giọng đọc. YouTube không cấm kênh faceless, giọng AI, hình ảnh AI hay avatar AI. YouTube từ chối bật kiếm tiền cho những kênh có các video na ná nhau, dựa vào một công thức lặp đi lặp lại, hoặc dùng lại nội dung mà không thêm gì của mình. Unslop đối chiếu kênh của bạn và từng bản nháp video với các chính sách đã công bố đó, rồi chỉ ra ba việc cần sửa trước, kèm bằng chứng.

- **Miễn phí và chạy ngay trên máy bạn.** Không cần tài khoản, không dùng dịch vụ dữ liệu trả phí, không có telemetry.
- **Không cần API key.** API key miễn phí của YouTube Data API là tùy chọn; có key thì đọc được toàn bộ kênh.
- **Kết quả do code tính.** Cùng một đầu vào thì luôn ra cùng một kết quả. AI agent của bạn giải thích kết quả chứ không tự bịa ra. Không có điểm số trên thang 100: mỗi dấu hiệu ghi rõ ở những video nào và cho biết hiệu chỉnh ủng hộ nó đến đâu.
- **Dùng được với mọi agent.** Một engine duy nhất đứng sau CLI, MCP server và các skill `SKILL.md` chuẩn cho Claude Code, Codex, Grok và các agent khác.
- **Có cả trên trình duyệt.** Chrome, Edge và Firefox, cài bằng tay từ file zip. Xem [Tiện ích trình duyệt](#tiện-ích-trình-duyệt).
- **Đã thử trên kênh thật.** Đến nay là 10 kênh, bên cạnh bộ golden set dựng từ chính các ví dụ được phép và không được phép của YouTube.

```bash
npx unslop-channel check @yourchannel
```

Báo cáo có bản tiếng Việt: thêm `--lang vi` (hoặc ghi `lang: vi` trong `unslop.config.yaml`, hoặc truyền `lang` cho các tool MCP). Chỉ câu chữ thay đổi, kết quả vẫn y nguyên. Kết luận sẽ là **Chưa thấy lỗi**, **Cần sửa** hoặc **Chưa đủ dữ liệu**, và mỗi phát hiện được ghi **Rủi ro cao** hoặc **Rủi ro thấp**. Báo cáo HTML chứa cả hai ngôn ngữ, có nút chuyển EN | VI ở đầu trang; `--lang` chọn ngôn ngữ hiện ra trước.

```bash
npx unslop-channel check @yourchannel --lang vi
```

## Bạn nhận được gì

Một báo cáo gói gọn trong một trang. Dưới đây là báo cáo của một kênh hư cấu dùng đi dùng lại một dàn ý, chỉ thay tên hành tinh:

```text
# Unslop channel check: Cosmic Countdown (fictional example)

Needs fixing · 1 high risk, 3 low risk · 4 of 5 measured rules flagged · 12 videos, 12 transcripts

Fix first: Mass-production patterns

## Fix these first

1. Mass-production patterns (High risk, measured): Space uploads out ...
   - "Top 7 Facts About Venus ..." (published 4 min after "Top 10 Facts About Mars ...")
2. Script repetition (Low risk, measured): 12 of 12 scripts read like another one with
   the subject swapped. Write each script from its own research instead
   of filling a fixed outline. Start with the pairs listed as evidence.
   - "Top 7 Facts About Venus ..." and "Top 10 Facts About Mars ..."
     (100% of masked 5-word sequences are shared)
3. Title templating (Low risk, measured): 12 of 12 recent titles share one template. Give each video its own question or claim ...
```

Bạn có thể tự thử, không cần mạng:

```bash
npx unslop-channel check --from examples/channels/templated-channel.json
npx unslop-channel check --from examples/channels/original-channel.json
```

## Sáu chính sách YouTube mà Unslop kiểm tra

YouTube nêu rõ những lý do khiến một kênh mất kiếm tiền. Unslop đối chiếu kênh và bản nháp của bạn với từng lý do đó.

| Chính sách YouTube | Được phép | Không được phép | Unslop làm gì |
|---|---|---|---|
| [**Generic or Repetitive Content**](https://support.google.com/youtube/answer/1311392) | Dùng chung phần mở đầu và kết thúc; kênh làm series hoặc review mà mỗi video có trọng tâm riêng | Các video gần như giống hệt nhau, một khuôn câu chuyện lặp đi lặp lại, nội dung AI sản xuất hàng loạt từ template chung chung | Đo mức lặp lại của kịch bản, khuôn tiêu đề và việc đăng hàng loạt trên kênh của bạn |
| [**Reused content**](https://support.google.com/youtube/answer/1311392) | Review, reaction, và cảnh quay được dựng lại kèm bình luận của bạn | Ghép clip mà gần như không có lời dẫn, đọc lại bài viết của người khác, đăng lại gần như nguyên bản. Áp dụng kể cả khi bạn đã được cho phép | Đo tỷ lệ cảnh quay lấy từ bên ngoài mà bạn chưa biến đổi, và phần lời đọc nguyên văn từ nguồn |
| [**Unsatisfying or Off-putting Content**](https://support.google.com/youtube/answer/1311392) | Dùng AI để minh họa câu chuyện do bạn tự nghĩ ra | Công thức thao túng cảm xúc, clip AI gây sốc, cảnh giả trông như thật về người thật hoặc thảm họa | Kiểm tra ý tưởng có góc nhìn thật không và video có làm đúng điều tiêu đề hứa không; có bảng tiêu chí cho người duyệt về các công thức gây sốc |
| [**AI Personas Related to Sensitive Topics**](https://support.google.com/youtube/answer/1311392) | Avatar AI dẫn video nấu ăn hoặc lịch sử | "Bác sĩ", "luật sư" hay "cố vấn tài chính" AI đóng vai chuyên gia thật | Đánh dấu những lời tự nhận là chuyên gia về sức khỏe, pháp luật, tài chính và chính trị |
| [**AI Disclosure**](https://support.google.com/youtube/answer/14328491) | Hoạt hình cách điệu; dùng AI hỗ trợ viết kịch bản, đặt tiêu đề và làm thumbnail | Nội dung tổng hợp trông như thật mà không khai báo; người thật bị làm cho nói điều họ không nói | Chặn bản dựng có nội dung trông như thật mà chưa khai báo, có giọng nhái hoặc avatar của người thật khi chưa được cho phép |
| [**Spam**](https://support.google.com/youtube/answer/2801973) | Đăng đều đặn những video do chính bạn làm | Sản xuất tự động hàng loạt, nội dung cào về (scrape), lách hệ thống phát hiện, clickbait lừa dối | Đánh dấu việc đăng dồn dập và đăng nhiều video trong một ngày (phần mô tả rập khuôn chỉ là ghi chú); không bao giờ gợi ý cách lách hệ thống phát hiện |

YouTube không công bố con số nào cho các chính sách này: không có tỷ lệ giống nhau, không có số video, không có giới hạn số lần đăng. Các ngưỡng là của riêng Unslop, được công khai, và được ghi rõ là ước tính. Bảng đối chiếu đầy đủ kèm nguồn nằm trong [docs/policy-map.md](../policy-map.md).

## Unslop làm hai việc

### 1. Kiểm tra kênh

*"Kênh này có nguy cơ mất kiếm tiền không?"*

```bash
npx unslop-channel check @handle                      # toàn bộ lịch sử upload, không cần key
npx unslop-channel check https://youtu.be/VIDEO_ID    # link video cũng hoạt động
npx unslop-channel check @handle --feed-only          # ~15 video mới nhất, ít request nhất
YOUTUBE_API_KEY=... npx unslop-channel check @handle  # danh sách video từ API chính thức
npx unslop-channel check @handle --transcripts ./transcripts --format html --out report.html
```

Transcript không cần cài đặt gì. File của chính bạn luôn được ưu tiên. Với những video còn lại, Unslop chọn khoảng 12 video rải đều trong toàn bộ lịch sử kênh và đọc phụ đề công khai của chúng: đọc trực tiếp ở những nơi YouTube còn cho đọc, nếu không thì đọc từ bảng "Show transcript" trên trang video công khai, mở bằng Chrome có sẵn trên máy bạn, chạy ẩn, với một profile tạm sẽ bị xóa ngay sau đó. Thêm `--show-browser` để xem nó chạy, `--no-browser` hoặc `--no-transcripts` để tắt. Khi không đọc được transcript nào, dòng kịch bản ghi "Not measured" kèm lý do. Trường hợp này không bao giờ được báo là "No flags".

| Dấu hiệu | Mục chính sách | Loại |
|---|---|---|
| Tiêu đề theo khuôn | Generic or Repetitive Content | đo bằng code |
| Thumbnail na ná nhau: một bố cục dùng lại ở nhiều video | Generic or Repetitive Content | đo bằng code |
| Cảnh quay dùng lại: cùng những cảnh xuất hiện ở nhiều video, đo trên khung hình xem trước | Reused Content, Generic or Repetitive Content | đo bằng code |
| Kịch bản lặp lại: đo trên transcript của bạn, hoặc trên phụ đề công khai của khoảng 12 video rải đều trong lịch sử kênh | Generic or Repetitive Content | đo bằng code |
| Dấu hiệu sản xuất hàng loạt: đăng dồn dập, đăng nhiều video trong một ngày (đăng thành đợt trong ngày và mô tả rập khuôn chỉ là ghi chú) | Generic or Repetitive Content, Spam policy | đo bằng code |
| Đóng vai chuyên gia về sức khỏe, pháp luật, tài chính hoặc chính trị | AI Personas Related to Sensitive Topics | quy tắc cứng |
| Người xem phàn nàn trong bình luận công khai (trọng số thấp nhất) | Ý kiến người xem, không phải phép kiểm tra theo chính sách | đo bằng code |
| Dấu hiệu có người thật làm: nguồn được dẫn, đính chính, trang Giới thiệu. Báo cáo nêu thể loại của kênh (kiến thức, kể chuyện, âm nhạc) và chỉ đòi nguồn ở kênh kiến thức | Điểm cộng; là ghi chú với kênh kiến thức không có nguồn, không bao giờ bị trừ | đo bằng code |
| Video thay thế được cho nhau, tính mới, nội dung dùng lại, công thức cảm xúc, nhân vật đóng vai, khai báo AI | Nhiều mục | cần người đánh giá |

Bạn có thể dán `@handle`, channel ID (`UC...`), URL bất kỳ của kênh, hoặc link tới một video của kênh.

Kết quả mở đầu bằng các con số đếm được ("9 of 12 recent titles share one template") và một kết luận: **No flags**, **Needs fixing** hoặc **Not enough data** (bản tiếng Việt: Chưa thấy lỗi, Cần sửa, Chưa đủ dữ liệu). Mỗi quy tắc báo lỗi được ghi **High risk** hoặc **Low risk** (Rủi ro cao, Rủi ro thấp), và dòng đầu đếm số lượng từng loại ("Needs fixing · 1 high risk, 2 low risk"). Rủi ro thấp vẫn cần sửa: nhãn này cho biết bằng chứng và hiệu chỉnh ủng hộ phát hiện đến đâu, không có nghĩa là bỏ qua được. Chỉ những quy tắc do code kiểm tra và đã qua hiệu chỉnh mới có thể là rủi ro cao. Không có điểm số: trên 59 cặp kênh có độ phổ biến tương đương, một bên bị tắt kiếm tiền và một bên đang kiếm tiền, một con số 0-100 không phân biệt được hai nhóm, nên báo cáo mở đầu bằng những gì tìm thấy và những gì cần sửa. Kết quả tính theo dấu hiệu nặng nhất, không lấy trung bình, vì chỉ cần vướng một mục chính sách là đủ để mất kiếm tiền. Mỗi quy tắc ghi rõ hiệu chỉnh ủng hộ nó đến đâu: **Backed by calibration** (hiện là dấu hiệu sản xuất hàng loạt), **Early signal** (thumbnail na ná nhau), **Policy rule** (đóng vai chuyên gia), **Not calibrated yet** (các quy tắc còn lại), hoặc **Being calibrated** (hình tĩnh, chỉ nêu trong báo cáo). Báo cáo Markdown và JSON in nhãn này; báo cáo HTML và tiện ích trình duyệt thì hiện một trạng thái cho mỗi mục ("Rủi ro thấp · Nên sửa") và chỉ thêm câu "Mục này còn mới, có thể báo nhầm." vào cờ của quy tắc chưa được hiệu chỉnh ủng hộ. Một dấu hiệu yếu đứng một mình (tiêu đề, thumbnail, cảnh quay dùng lại, người xem phàn nàn) chỉ hiện dưới dạng ghi chú và không quyết định kết quả: nó chỉ được tính khi kịch bản cũng lặp lại, hoặc khi hai dấu hiệu yếu cùng bị đánh dấu. Kênh có dưới 5 video nhận "Not enough data", không bao giờ nhận "No flags".

YouTube nói người xét duyệt của họ có thể tập trung vào các video mới nhất và nhiều lượt xem nhất của kênh, nên Unslop lấy mẫu đúng những video đó. Xem [docs/policy-map.md](../policy-map.md) để biết mỗi mục kiểm tra ứng với chính sách đã công bố nào, và những gì còn chưa biết.

### 2. Video gate

*"Video này có đủ độc đáo để đáng làm không?"* Bạn chỉ cần chỉ `check` vào những gì đang có. Không phải điền gì, và lệnh không bao giờ hỏi lại:

```bash
npx unslop-channel check drafts/my-video                 # một thư mục có kịch bản
npx unslop-channel check my-script.docx                  # .md, .txt, .docx, .srt hoặc .vtt
npx unslop-channel check https://youtu.be/<unlisted-id>  # một video để chế độ không công khai, so với kênh của bạn
```

Dòng đầu tiên cho biết phần kiểm tra nào đã chạy và vì sao (`Draft check: drafts/my-video is a folder`). `--draft` hoặc `--channel` đứng một mình sẽ ép chọn phần kiểm tra đó (`--channel` đi kèm @handle hoặc link kênh thì là kênh dùng để so bản nháp). Google Doc dùng được sau khi tải về dạng `.docx`. File trên máy được đọc tại chỗ và không bao giờ được gửi đi đâu.

Tiêu đề lấy từ dòng hoặc heading đầu tiên của kịch bản (`--title` để đổi), và các link trong kịch bản trở thành danh sách nguồn. Mỗi bước chạy khi có đủ dữ liệu để kiểm tra; các bước còn lại ghi **Not checked** (Chưa kiểm tra) kèm điều cần có để chạy được:

| Bước | Chạy khi | Rủi ro cao khi |
|---|---|---|
| Ý tưởng | bạn đưa `--idea` hoặc `--vs <video cạnh tranh>` (hoặc có `pitch.yaml`) | không bao giờ chỉ vì thiếu dữ liệu; ý tưởng hoặc điểm hơn còn mơ hồ là rủi ro thấp |
| Kịch bản | có kịch bản | kịch bản đọc nguyên văn một nguồn được trích, hoặc đóng vai bác sĩ hoặc luật sư. Kịch bản cũ chỉ thay chủ đề (`--previous scripts/`, hoặc các video của chính kênh khi kiểm tra link không công khai) là rủi ro thấp cho tới khi được hiệu chỉnh |
| Bản dựng | bạn nêu thông tin về video (hoặc có `manifest.yaml`) | giọng nói hoặc gương mặt của người thật bị nhái khi chưa được cho phép, tư liệu bên ngoài không có giấy phép, hoặc nội dung tổng hợp trông như thật mà không khai báo |

Khi bạn nêu tên kênh (`--channel @handle`, hoặc `channel.handle` trong `unslop.config.yaml`), bản nháp trên máy còn được so với các video gần đây của bạn: cùng một dàn ý chỉ thay chủ đề là rủi ro thấp, và chỉ thành rủi ro cao khi đã có hiệu chỉnh ủng hộ. Kịch bản cũng được đối chiếu với tiêu đề: tiêu đề "Top 10" mà kịch bản chỉ có bảy mục đánh số, hoặc tiêu đề nhắc tới điều kịch bản không hề nói, là rủi ro thấp. Khi có kịch bản, bản nháp còn được so với các video cạnh tranh cùng chủ đề: những link `--vs` bạn đưa, hoặc nếu không có thì các video dài đứng đầu từ kênh khác mà trang tìm kiếm công khai của YouTube trả về cho tiêu đề đó (`--no-search` hoặc `fetch.search: false` để tắt). Kịch bản đọc nguyên văn lời dẫn của đối thủ là rủi ro thấp. Các đoạn trong ngoặc kép, hoặc trên dòng bắt đầu bằng `Quote:` hay `>`, được bỏ qua khi chúng chiếm dưới 40% kịch bản; vượt mức đó thì không bỏ qua đoạn nào. Lượt tìm kiếm gửi tiêu đề bản nháp (lấy từ kịch bản nếu bạn không đưa) tới YouTube từ máy bạn, nên một tiêu đề tạm chưa công bố sẽ rời khỏi máy; dùng `--no-search` hoặc `--vs` nếu điều đó quan trọng với bạn. Đó là một lượt đọc trang công khai giống các lượt đọc kênh không cần key: chạy giãn cách, không bao giờ thử lại, và được ghi trong phần giới hạn của báo cáo. Nếu bản nháp đã đăng trên kênh của bạn và bạn dùng `--channel`, video đã đăng đó không bị loại khỏi phép so dàn ý. Một mục riêng **Ads on this video** cho biết bản nháp có dễ bị giới hạn quảng cáo theo nguyên tắc nội dung phù hợp với nhà quảng cáo của YouTube hay không (hiện chỉ cho tiếng Anh). Đây là phép kiểm tra từ ngữ và chủ đề, không phải dự đoán, và không bao giờ thay đổi kết quả.

Những gì công cụ không thể biết (giọng AI nhái, gương mặt người thật trên avatar, cảnh quay bên ngoài, nhãn nội dung tổng hợp, nguồn còn thiếu) được liệt kê thành **ghi chú**: điều gì áp dụng nếu điều đó đúng. Ghi chú không bao giờ thay đổi kết quả. Hãy nêu thông tin để ẩn ghi chú và để quy tắc kiểm tra: `--voice human|ai|cloned`, `--presenter none|self|ai-avatar|real-person`, `--footage none|stock|third-party`, `--ai-label on|off`, hoặc cùng các khóa đó dưới `draft:` trong `unslop.config.yaml` để áp dụng cho cả kênh.

Trong terminal, báo cáo mở ra thành một trang: kịch bản của bạn kèm mốc thời gian, những đoạn cũng có trong một kịch bản cũ, các con số không có nguồn và các câu sáo mòn được đánh dấu ngay tại chỗ, những gì là của riêng bạn, và tối đa ba việc cần sửa, mỗi việc kèm mốc thời gian và video cũ bị trùng. Kiểm tra lại cùng bản nháp sau khi sửa, trang sẽ mở đầu bằng những gì đã thay đổi so với lần kiểm tra đầu (lưu trên máy này, không lưu chữ của kịch bản; `--fresh` để bắt đầu lại, `--no-cache` để không lưu gì). Khi chạy qua agent, agent còn trả lời 10 câu hỏi dành cho người duyệt; câu trả lời được ghi nhãn riêng và không bao giờ thay đổi kết quả.

Kết quả là **No flags**, **Needs fixing** hoặc **Not enough data**, mỗi phát hiện được ghi **High risk** hoặc **Low risk**. Với `--exit-code`, lệnh thoát với mã 0 khi No flags hoặc Not enough data, mã 1 khi cần sửa nhưng chỉ có rủi ro thấp, mã 2 khi có phát hiện rủi ro cao, nên cũng dùng được trong CI. Không có cờ đó thì một lần chạy xong luôn thoát với mã 0, còn mã 3 nghĩa là chính lần chạy bị lỗi. Không có "pass": "No flags" nghĩa là không quy tắc nào được kiểm tra báo lỗi, chứ không phải là lời hứa. Các lệnh từng bước của bản trước (`init`, rồi `check pitch|script|cut <thư mục>` với `pitch.yaml`, `sources.csv` và `manifest.yaml`) vẫn dùng được và vẫn chặn khi thiếu dữ liệu, cho CI nào đang dựa vào chúng.

## Vì sao kết quả đáng tin

**Chỉ báo những gì code đo được.** Cái gì đếm được thì đều do code đếm, và phần kiểm tra kênh không báo cáo gì ngoài những thứ đó. Các câu hỏi cần người đánh giá ("video này có thêm gì mới không?") dự kiến có ở bản hosted. Video gate vẫn liệt kê các câu hỏi đánh giá của riêng nó cho người duyệt bản nháp, hiển thị tách khỏi các mục đo bằng code.

**Được thiết kế để tránh báo nhầm.** Những khuôn mẫu bề ngoài rất dễ bị hiểu sai, vì vậy:

- Một kênh mà hầu hết tiêu đề bắt đầu bằng "Tại sao" vẫn qua. Phần khung chung chỉ gồm hư từ thì không phải là khuôn; mỗi video một câu hỏi chính là điều chính sách cho phép.
- Riêng việc tiêu đề lặp lại thì chỉ là một dấu hiệu. Nó chỉ bị tính cho bạn khi kịch bản của các video đó cũng lặp lại, và được gỡ khi các kịch bản khác nhau.
- Thumbnail na ná nhau cũng chỉ là một dấu hiệu, không bao giờ là High risk, và được gỡ theo cách tương tự. Cùng phông chữ, màu sắc và logo nhưng mỗi lần một hình khác thì là nhận diện thương hiệu, và vẫn qua: chỉ những thumbnail gần như cùng một hình mới bị gom nhóm.
- Phần mở đầu và kết thúc dùng chung được bỏ qua.
- Độ dài video đều nhau có được nêu trong báo cáo, nhưng không bao giờ bị tính.
- Gắn tên kênh vào mọi tiêu đề là nhận diện thương hiệu, không phải khuôn.
- Một link chỉ được tính là nguồn khi nó dẫn tới tài liệu tham khảo bên ngoài dành cho chính video đó. Link shop, link mạng xã hội, link "watch next", trang web của chính bạn, và cùng một link dán dưới mọi video thì không được tính.
- Cảnh quay stock có giấy phép, có lời dẫn của chính bạn đè lên, không bị tính là dùng lại.
- Giọng AI, hình ảnh AI hay người dẫn là avatar AI không phải là dấu hiệu. Unslop không phải công cụ phát hiện AI; các chính sách nói về nội dung, không nói về công cụ.
- Chỉ những quy tắc do code kiểm tra mới có thể đánh trượt một kênh hoặc chặn một bản nháp. Khi kiểm tra bản nháp, câu trả lời cho các câu hỏi dành cho người duyệt (của bạn, của người duyệt hay của agent) được hiển thị cạnh kết quả và không bao giờ thay đổi kết quả. Ở các lệnh từng bước (`check pitch|script|cut`), một đánh giá có thể đưa ra cảnh báo, không bao giờ chặn.

Mỗi điều trên đều có một test dùng dữ liệu hư cấu trong `test/`.

**Được test bằng chính các ví dụ của YouTube.** [`golden/`](../../golden/) chứa một trường hợp hư cấu cho mỗi ví dụ mà YouTube công bố là được phép (cùng phần mở đầu và kết thúc, series có nhân vật xuất hiện lại, kênh review sản phẩm, clip dùng trong bài review phê bình, dùng AI để minh họa câu chuyện của chính bạn, và nhiều ví dụ khác). Trường hợp nào cũng phải cho ra kết quả không có dấu hiệu nào, nếu không thì build sẽ lỗi. Các ví dụ không được phép đã công bố mà code kiểm tra được, chẳng hạn "bác sĩ" AI, thì phải bị đánh dấu.

**Đã thử trên kênh thật.** Đến nay Unslop đã chạy trên 10 kênh thật: 9 kênh AI công khai thuộc ba kiểu (người dẫn là avatar AI, video do AI tạo, và cảnh quay stock hoặc dùng lại) và 1 kênh của chính chúng tôi. Lần kiểm tra bản 0.1.1 không phát hiện thêm trường hợp báo nhầm mới nào. Phần kiểm tra thumbnail ở bản 0.2.0 được thử trên 54 kênh công khai nữa, gồm cả kênh làm bằng AI và kênh lên hình: không kênh nào chạm ngưỡng đánh dấu, nhóm thumbnail na ná nhau lớn nhất là 5 trong 15, và một kênh lên hình dùng một bố cục thương hiệu cho mọi thumbnail vẫn dừng ở 3 trong 15. Tên các kênh không được nêu ở đây, vì báo cáo là dành cho chủ kênh, không phải lời phán xét công khai về công việc của người khác.

**Không có gì sai thì nó nói là không có.** Nếu không quy tắc nào báo lỗi, báo cáo ghi "No flags" rồi dừng. Nó không bịa ra việc cần sửa để tỏ ra hữu ích.

**Trích dẫn, không đoán.** Mọi phát hiện đều ghi rõ những video, tiêu đề hoặc dòng mà nó đã đếm. Nó không bao giờ đoán thứ gì đó có phải do AI làm hay không.

**Ngưỡng công khai.** `npx unslop-channel explain` in ra cách tính từng dấu hiệu, các ngưỡng của nó và các trường hợp báo nhầm đã biết. Bạn có thể đổi bất kỳ ngưỡng nào cho từng kênh trong `unslop.config.yaml`.

**Trung thực về bằng chứng.** YouTube không công bố ngưỡng bằng con số nào, nên mọi ngưỡng ở đây là của chúng tôi và được ghi rõ như vậy. `explain` cũng nói cơ sở trong chính sách đã công bố của từng dấu hiệu mạnh đến đâu: mạnh với kịch bản lặp lại, yếu với khuôn tiêu đề.

**Trung thực về giới hạn.** Báo cáo dùng cách nói "mức độ khớp với chính sách đã công bố". Nó không bao giờ dùng chữ "safe" hay "xác suất bị tắt kiếm tiền". Chỉ YouTube quyết định việc kiếm tiền, và "No flags" không phải là lời hứa.

## Dùng qua agent của bạn

Các skill lo phần quy trình; phần đo và tính kết quả do engine làm.

Cách nhanh nhất là dán câu này vào agent của bạn và để nó tự cài:

```text
Install the channel-check and video-gate skills from https://github.com/udify-hq/unslop-channel, then check my channel @yourchannel.
```

<details>
<summary><strong>Claude Code</strong></summary>

```text
/plugin marketplace add udify-hq/unslop-channel
/plugin install unslop-channel@unslop
```

Lệnh này cài hai skill `channel-check` và `video-gate` cùng với MCP server.

</details>

<details>
<summary><strong>Codex, Grok, Cursor, Gemini CLI và các agent khác đọc được Agent Skills</strong></summary>

```bash
npx skills@latest add udify-hq/unslop-channel
```

Các skill gọi CLI qua `npx`, nên không cần cài gì thêm.

Mỗi skill chỉ là một thư mục có file `SKILL.md`, nên chép thẳng vào cũng được. Ví dụ, Grok Build đọc `~/.grok/skills/` và `~/.agents/skills/`:

```bash
git clone https://github.com/udify-hq/unslop-channel && cp -r unslop-channel/skills/* ~/.agents/skills/
```

</details>

<details>
<summary><strong>MCP client bất kỳ</strong></summary>

```json
{
  "mcpServers": {
    "unslop-channel": { "command": "npx", "args": ["-y", "unslop-channel", "mcp"] }
  }
}
```

Tools: `audit_channel`, `check_video_draft`, `compare_scripts`, `explain_signal`. Tất cả đều chỉ đọc.

Server có trên [Glama](https://glama.ai/mcp/servers/udify-hq/unslop-channel), nơi bạn có thể xem các tool và điểm chất lượng của nó trước khi cài, và có trên MCP Registry chính thức với tên `io.github.udify-hq/unslop-channel`.

</details>

Sau đó hỏi: *"Check my channel @handle"* hoặc *"Check my draft in drafts/my-video"*.

Muốn agent tự chạy gate mà không cần bạn nhắc, hãy dán [examples/AGENTS-snippet.md](../../examples/AGENTS-snippet.md) vào repo sản xuất video của bạn.

## Tiện ích trình duyệt

![Side panel của Unslop mở cạnh trang một kênh hư cấu: Needs fixing, 4 trong 5 quy tắc đã đo báo lỗi, 1 rủi ro cao và 3 rủi ro thấp, Fix first: Mass-production patterns, rồi các quy tắc đầu tiên kèm kết quả](https://raw.githubusercontent.com/udify-hq/unslop-channel/main/assets/extension-panel.png)

Vẫn là lần kiểm tra đó, nhưng chạy trên Chrome, Edge và Firefox, cho lúc bạn không muốn mở terminal. Nút trên thanh công cụ mở side panel (trên Firefox là sidebar). Ở trang kênh hoặc trang video YouTube, nút **Check this channel** chạy kiểm tra ngay trong trình duyệt của bạn. Với cùng dữ liệu, báo cáo khớp với báo cáo của CLI. Tiện ích không đăng bài, không bấm thích, không bình luận, không đăng nhập, và các request do chính tiện ích gửi đi không kèm cookie. Để đọc transcript, tiện ích mở từng video trong mẫu (khoảng 12 video) ở một tab nền, đã tắt tiếng và tạm dừng, mỗi lần một tab, rồi đọc khung "Show transcript" của chính trang đó; tab tự đóng khi đọc xong. Tab đó là một tab bình thường: nếu bạn đang đăng nhập YouTube thì tab dùng phiên đăng nhập của bạn, và có thể thêm các video đó vào lịch sử xem hoặc được tính là một lượt xem, giống như khi bạn tự mở. Kịch bản lặp lại tối đa là Rủi ro thấp, giống CLI, cho tới khi được hiệu chỉnh.

Không có gì được tải lên. Không cần tài khoản, không có telemetry. YouTube Data API key là tùy chọn, lưu ở trang options của tiện ích. Key chỉ nằm trong local storage của tiện ích và chỉ được gửi tới API chính thức, giống như `YOUTUBE_API_KEY` của CLI. Để trống thì tiện ích đọc các trang công khai. YouTube từ chối các yêu cầu "trang tiếp theo" (toàn bộ lịch sử video và bình luận) khi chúng đến từ trang của tiện ích, nên tiện ích gửi vài yêu cầu đó từ một tab youtube.com bạn đang mở, qua một đoạn script nhỏ trên các trang youtube.com: cùng yêu cầu, nguồn gửi đúng là của YouTube, không kèm cookie, không đổi header nào. Nếu chưa mở tab youtube.com nào, hoặc tab đó được mở trước khi bạn cài hay cập nhật tiện ích, báo cáo sẽ nói rõ và nhắc bạn mở hoặc tải lại tab. **Clear data** xóa key, báo cáo đã lưu và cache. **Download Markdown** và **Download JSON** lưu báo cáo theo đúng hai định dạng của CLI.

![Ba side panel: Needs fixing trên một kênh hư cấu đi theo khuôn, No flags trên một kênh hư cấu tự làm nội dung, và cùng kết quả Needs fixing ở chế độ tối](https://raw.githubusercontent.com/udify-hq/unslop-channel/main/assets/extension-states.png)

Tiện ích chưa có trên store. Hai file zip được đính kèm vào [GitHub release](https://github.com/udify-hq/unslop-channel/releases) mỗi khi một phiên bản được phát hành. Bạn cũng có thể tự build ra đúng các thư mục đó:

```bash
npm run build:extension
```

Lệnh này tạo ra `dist-extension/chromium/` (Chrome và Edge), `dist-extension/firefox/` (Firefox), và hai file zip nằm cạnh đó: `unslop-channel-chromium.zip` và `unslop-channel-firefox.zip`. Mỗi file zip có `manifest.json` ngay ở thư mục gốc. Bước tạo zip cần `python3` và module `zipfile` trong thư viện chuẩn. Hai thư mục chưa nén được tạo ra trước bước zip.

### Chrome và Edge

1. Tải `unslop-channel-chromium.zip` từ GitHub release, hoặc dùng thư mục `dist-extension/chromium/` sau khi build.
2. Giải nén. `manifest.json` nằm ngay trong thư mục đó, không nằm trong một thư mục con.
3. Mở `chrome://extensions` trên Chrome, hoặc `edge://extensions` trên Edge.
4. Bật **Developer mode**. Chrome và Edge sẽ cảnh báo rằng tiện ích cài theo cách này không đến từ Chrome Web Store hay Edge Add-ons, và rằng tiện ích chạy ở Developer mode có thể gây hại. Khi cài bằng tay thì cảnh báo đó là bình thường. Unslop xin quyền đọc YouTube, máy chủ ảnh của YouTube và, khi bạn có đặt key, `www.googleapis.com`, cùng với bộ nhớ của chính tiện ích.
5. Bấm **Load unpacked** và chọn thư mục đã giải nén.
6. Mở một trang kênh hoặc video YouTube rồi bấm nút Unslop. Side panel mở ra.

### Firefox

1. Tải `unslop-channel-firefox.zip` từ GitHub release, hoặc dùng thư mục `dist-extension/firefox/` sau khi build.
2. Giải nén nếu bạn muốn dùng thư mục. Firefox cũng nhận chính file zip.
3. Mở `about:debugging#/runtime/this-firefox`.
4. Bấm **Load Temporary Add-on** và chọn `manifest.json` trong thư mục đã giải nén, hoặc chọn file zip.
5. Mở một trang kênh hoặc video YouTube rồi mở sidebar Unslop từ nút trên thanh công cụ hoặc menu sidebar.

Add-on tạm của Firefox bị gỡ mỗi khi Firefox khởi động lại. Sau mỗi lần khởi động lại, bạn cần nạp lại add-on. Add-on tạm vốn hoạt động như vậy.

Firefox không cấp quyền truy cập trang web lúc cài. Trước lần kiểm tra đầu tiên, hãy mở Add-ons Manager (`about:addons`), chọn Unslop, mở **Permissions**, rồi cho phép `www.youtube.com`, `youtu.be`, `i.ytimg.com` và `www.googleapis.com`. Chừng nào chưa cho phép, **Check this channel** không đọc được kênh.

## Dữ liệu của bạn

- Mọi thứ chạy ngay trên máy bạn. Không có gì được tải lên, và không có telemetry.
- Khi không có key, các request mạng chỉ đi tới `youtube.com` và máy chủ ảnh của YouTube là `i.ytimg.com`. Từ `youtube.com`: feed công khai của kênh, trang playlist video đã đăng công khai của kênh (toàn bộ lịch sử đăng), và, chỉ với các video trong mẫu (mặc định là 20 video mới nhất cộng 10 video nhiều lượt xem nhất), trang video công khai cùng trang bình luận đầu tiên của video đó. Từ `i.ytimg.com`: thumbnail công khai của từng video, và với các video trong mẫu là những khung hình xem trước nhỏ mà YouTube hiện trên thanh tiến trình. Hình ảnh được rút gọn thành mã băm 64 bit ngay trong bộ nhớ và không được lưu lại. Không tải video hay audio nào về, và không đọc tên người viết bình luận.
- Transcript: với khoảng 12 video rải đều trong lịch sử kênh, Unslop đọc phần chữ của phụ đề công khai. Khi YouTube chỉ trả phụ đề cho trình duyệt, Unslop mở Google Chrome có sẵn trên máy bạn, chạy ẩn, với một profile tạm mới, mở trang video công khai trên `youtube.com`, bấm nút "Show transcript" của chính trang đó và đọc phần chữ. Profile Chrome, tab, cookie và tài khoản của bạn không bao giờ bị mở, không có tài khoản nào được đăng nhập, và profile tạm bị xóa khi lần chạy kết thúc. Unslop không làm giả token xác minh, không dùng proxy và không giả làm ứng dụng khác. Nếu máy chưa cài Chrome hoặc YouTube đòi xác minh, báo cáo ghi rõ là kịch bản chưa được đo; `--show-browser` mở cửa sổ ra để bạn tự trả lời bước xác minh đó.
- Transcript tải về được lưu thành file text, còn mã băm 64 bit của khung hình xem trước được lưu thành các file JSON nhỏ (không bao giờ lưu hình), trong một thư mục cache trên máy bạn (`~/.cache/unslop-channel`, hoặc `UNSLOP_CACHE_DIR`), để lần chạy sau chỉ phải đọc video mới. Bạn có thể xóa thư mục này bất cứ lúc nào, hoặc thêm `--no-cache`.
- Ngoài feed ra, các lượt đọc trang này nằm ngoài API chính thức. Chúng được giãn nhịp, đọc từng trang một, không bao giờ thử lại, và dừng ngay ở lần bị từ chối đầu tiên; khi đó báo cáo sẽ ghi rõ. Tắt chúng bằng `--no-history`, `--no-frames`, `--no-comments`, `--no-transcripts` (hoặc chỉ tắt đường đọc qua Chrome bằng `--no-browser`), tắt tất cả một lượt bằng `--feed-only`, hoặc tắt hẳn bằng `fetch:` trong `unslop.config.yaml`.
- Một snapshot đã lưu (lệnh `snapshot`) chứa mã băm khung hình, nội dung bình luận và các transcript đã đọc. Với `@handle` hoặc link video, có thêm một request đọc trang công khai đó để tìm channel ID; nếu đưa thẳng channel ID thì không cần tra. Lượt đọc trang này nằm ngoài API chính thức. Nếu điều đó quan trọng với bạn, hãy truyền channel ID hoặc đặt API key.
- Khi có `YOUTUBE_API_KEY`, danh sách video lấy từ YouTube Data API chính thức trên `googleapis.com`. Thumbnail, khung hình xem trước và bình luận vẫn được đọc như trên, trừ khi bạn tắt. Key được đọc từ biến môi trường và không bao giờ được ghi xuống ổ đĩa. Chạy `npx unslop-channel setup` để xem hướng dẫn từng bước lấy key miễn phí.
- Gate đọc các file trên máy và hoàn toàn không cần mạng.
- Tiện ích trình duyệt giữ API key (nếu có), báo cáo gần nhất và cache trong local storage của tiện ích. Clear data xóa sạch bộ nhớ đó. Không có gì trong đó được tải lên.
- Chỉ đọc: Unslop không bao giờ đăng, sửa hay thay đổi bất cứ thứ gì trên kênh.

## Những việc Unslop không làm

- Tạo video, kịch bản, giọng đọc hay thumbnail.
- "Nhân hóa" kịch bản để lọt qua các công cụ phát hiện AI. Mọi cách sửa được gợi ý đều thêm giá trị thật: một nguồn, một góc nhìn mới, cảnh quay tự làm, một lời khai báo trung thực.
- Tải video hay audio về, đăng nhập vào tài khoản, làm giả token xác minh, xoay vòng proxy hay giả làm ứng dụng khác. Phụ đề được đọc đúng theo cách người xem đọc: từ trang công khai, trong một trình duyệt thật trên máy bạn. Khi bị từ chối, Unslop dừng lại và nói rõ.
- Dự đoán doanh thu, RPM hay khả năng viral.

## Unslop được xây dựng thế nào

```text
ingest  ->  checks  ->  result  ->  report
```

- `src/ingest/` đọc một kênh (feed và các trang công khai, Data API, hoặc snapshot JSON) và các file bản nháp.
- `src/checks/` và `src/gate/` là các pure function nhỏ: dữ liệu vào, kết quả và bằng chứng ra. Không gọi mạng, không gọi model.
- `src/channel.ts` và `src/gate/index.ts` gộp chúng lại: dấu hiệu nặng nhất quyết định (một dấu hiệu về tiêu đề hoặc thumbnail đứng riêng lẻ chỉ là ghi chú), và xếp hạng ba việc cần sửa đầu tiên.
- `src/report.ts` xuất ra Markdown, JSON hoặc một trang HTML độc lập (self-contained).
- `src/cli.ts` và `src/mcp.ts` là lớp vỏ mỏng bọc quanh cùng các function đó.
- `skills/` chứa hai quy trình `SKILL.md` và các bảng tiêu chí đánh giá của chúng.

```bash
git clone https://github.com/udify-hq/unslop-channel && cd unslop-channel
npm install
npm test          # Node 22.18+ (các test chạy TypeScript trực tiếp)
npm run build
```

## Lộ trình

Kế hoạch theo thứ tự ưu tiên nằm trong [ROADMAP.md](../../ROADMAP.md), còn các yêu cầu đứng sau nó nằm trong [docs/PRD.md](../PRD.md).

- [x] v0.1: engine, CLI, MCP server, hai skill `channel-check` và `video-gate`
- [x] Golden set dựng từ các ví dụ được phép và không được phép mà YouTube đã công bố
- [x] Người dẫn là avatar AI trong bước kiểm tra bản dựng (cut gate)
- [x] Độ giống nhau của thumbnail (perceptual hashing)
- [x] Toàn bộ lịch sử đăng, cảnh quay dùng lại đo từ khung hình xem trước, người xem phàn nàn, tất cả đều không cần key
- [ ] Xuất bộ bằng chứng (evidence pack) cho đơn đăng ký và đơn kháng nghị Chương trình Đối tác YouTube
- [ ] Skill `fix-plan`: biến báo cáo kênh thành kế hoạch cho mười video tiếp theo
- [ ] Theo dõi thay đổi chính sách
- [ ] Hosted MCP cho các ứng dụng chat không có terminal, là dịch vụ trả phí. CLI, MCP server và các skill vẫn miễn phí và mã nguồn mở
- [ ] Bộ dữ liệu mở về kết quả kiểm tra và kết cục thực tế, chỉ gồm những ai tự nguyện tham gia

## Các dự án đi trước

Unslop mượn ý tưởng, không mượn câu chữ, từ các dự án chống slop khác: kiểm tra trước khi thay đổi bất cứ thứ gì và nói thẳng khi sản phẩm vốn đã tốt ([heydamir/unslop](https://github.com/heydamir/unslop)), quy tắc cứng thì chặn còn đánh giá thì chỉ góp ý ([Nutlope/hallmark](https://github.com/Nutlope/hallmark)), trích dẫn từng khuôn mẫu tìm thấy thay vì đoán ai viết ([petergyang/no-ai-slop](https://github.com/petergyang/no-ai-slop)), bộ phát hiện tất định, không dùng model và không cần key ([pbakaus/impeccable](https://github.com/pbakaus/impeccable)), và bộ lọc loại bỏ vấn đề mà không áp đặt phong cách ([miqdadbadjuber/anti-slop](https://github.com/miqdadbadjuber/anti-slop)).

## Đóng góp

Bạn nhận một kết quả đánh dấu mà bạn cho là sai? Hãy mở một [wrong call report](https://github.com/udify-hq/unslop-channel/issues/new?template=wrong-call.md). Những trường hợp báo sai đã được xác nhận sẽ trở thành test fixture.

Những chỗ phù hợp nhất để bắt đầu là: kênh fixture làm lộ ra một trường hợp báo nhầm, các ngưỡng, câu chữ của bảng tiêu chí và bản dịch. Xem [CONTRIBUTING.md](../../CONTRIBUTING.md).

## Giấy phép

Code: [Apache-2.0](../../LICENSE). Các bảng tiêu chí trong `skills/*/references/`: CC BY 4.0.

Không liên kết với YouTube hay Google, cũng không được YouTube hay Google xác nhận hoặc tài trợ. Các kênh, video và nguồn dùng làm ví dụ trong repository này đều là hư cấu.
