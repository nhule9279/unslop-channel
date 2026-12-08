# Unslop: Kiểm tra kênh AI

[English](../../README.md)

[![npm version](https://img.shields.io/npm/v/unslop-channel?style=flat-square)](https://www.npmjs.com/package/unslop-channel) [![npm downloads](https://img.shields.io/npm/dm/unslop-channel?style=flat-square)](https://www.npmjs.com/package/unslop-channel) [![CI](https://img.shields.io/github/actions/workflow/status/nhule9279/unslop-channel/ci.yml?branch=main&style=flat-square&label=CI)](https://github.com/nhule9279/unslop-channel/actions/workflows/ci.yml) [![license](https://img.shields.io/badge/license-Apache--2.0-blue?style=flat-square)](../../LICENSE) [![unslop-channel MCP server – quality and maintenance score on Glama](https://glama.ai/mcp/servers/nhule9279/unslop-channel/badges/score.svg)](https://glama.ai/mcp/servers/nhule9279/unslop-channel)

**Phát hiện những gì có thể khiến kênh YouTube faceless hoặc có hỗ trợ AI bị tước quyền kiếm tiền, trước khi bạn xuất bản.**

[![Hai báo cáo HTML của Unslop cho các kênh hư cấu, đặt cạnh nhau: bên trái, Needs fixing · 3 high risk, 1 low risk, Fix first: script repetition, 4 trong 5 rule đo được bị đánh dấu, kèm bản sửa đầu tiên và các video đứng sau nó; bên phải, No flags trên 5 rule đo được, không có gì cần sửa trước. Mỗi báo cáo liệt kê từng rule và calibration đứng sau nó đến đâu](https://raw.githubusercontent.com/nhule9279/unslop-channel/main/assets/hero.png)](#bạn-nhận-được-gì)

Dành cho kênh faceless, kênh avatar AI, và các creator xuất hiện trên camera sử dụng AI cho kịch bản, hình ảnh hoặc giọng nói. YouTube không cấm kênh faceless, giọng AI, hình ảnh AI hay avatar AI. YouTube từ chối kiếm tiền hóa các kênh có video giống nhau, dựa vào công thức lặp đi lặp lại, hoặc tái sử dụng nội dung mà không thêm giá trị gì. Unslop kiểm tra kênh của bạn và từng bản nháp video dựa trên các chính sách đã công bố đó, và cho bạn biết ba điều cần sửa trước, kèm bằng chứng.

- **Miễn phí, và chạy trên máy của bạn.** Không cần tài khoản, không cần nhà cung cấp dữ liệu trả phí, không có telemetry.
- **Không cần API key.** API key miễn phí của YouTube Data API là tùy chọn và mở khóa toàn bộ kênh.
- **Kết quả được tính bằng code.** Cùng một đầu vào luôn cho cùng một kết quả. AI agent của bạn giải thích kết quả; nó không bịa ra. Không có điểm số trên thang 100: mỗi cờ nêu tên các video của nó và nói calibration đứng sau nó đến đâu.
- **Hoạt động với bất kỳ agent nào.** Một engine đằng sau CLI, MCP server và các `SKILL.md` chuẩn cho Claude Code, Codex, Grok và các agent khác.
- **Dùng được trên trình duyệt.** Chrome, Edge và Firefox, cài bằng tay từ file zip. Xem [Tiện ích trình duyệt](#tiện-ích-trình-duyệt).
- **Được kiểm tra trên các kênh thật.** 10 kênh cho đến nay, trên nền tảng golden set được xây dựng từ các ví dụ được phép và không được phép của chính YouTube.

```bash
npx unslop-channel check @yourchannel
```

Báo cáo có bản tiếng Việt: thêm `--lang vi` (hoặc ghi `lang: vi` trong `unslop.config.yaml`, hoặc truyền `lang` cho các tool MCP). Chỉ lời văn thay đổi, kết quả giữ nguyên. Kết luận được viết là **Chưa thấy lỗi**, **Cần sửa** hoặc **Chưa đủ dữ liệu**, và mỗi phát hiện ghi **Rủi ro cao** hoặc **Rủi ro thấp**. Báo cáo HTML chứa cả hai ngôn ngữ, có nút chuyển EN | VI ở đầu trang; `--lang` chọn ngôn ngữ hiện ra trước.

```bash
npx unslop-channel check @yourchannel --lang vi
```

## Bạn nhận được gì

Một báo cáo một trang. Báo cáo này dành cho một kênh hư cấu tái sử dụng một dàn ý và thay đổi hành tinh:

```text
# Unslop channel check: Cosmic Countdown (fictional example)

Needs fixing · 3 high risk, 1 low risk · 4 of 5 measured rules flagged · 12 videos, 12 transcripts

Fix first: Script repetition

## Fix these first

1. Script repetition (High risk, measured): 12 of 12 scripts read like another one with
   the subject swapped. Write each script from its own research instead
   of filling a fixed outline. Start with the pairs listed as evidence.
   - "Top 7 Facts About Venus ..." and "Top 10 Facts About Mars ..."
     (100% of masked 5-word sequences are shared)
2. Title templating (High risk, measured): 12 of 12 recent titles share one template. Give each video its own question or claim ...
3. Mass-production patterns (High risk, measured): Space uploads out ...
   - "Top 7 Facts About Venus ..." (published 4 min after "Top 10 Facts About Mars ...")
```

Tự mình thử, offline:

```bash
npx unslop-channel check --from examples/channels/templated-channel.json
npx unslop-channel check --from examples/channels/original-channel.json
```

## Sáu chính sách YouTube mà nó kiểm tra

YouTube nêu rõ các lý do một kênh mất quyền kiếm tiền. Unslop kiểm tra kênh và bản nháp của bạn với từng lý do đó.

| Chính sách YouTube | Được phép | Không được phép | Unslop làm gì |
|---|---|---|---|
| [**Generic or Repetitive Content**](https://support.google.com/youtube/answer/1311392) | Phần mở đầu và kết thúc chung; kênh series hoặc review nơi mỗi video có trọng tâm riêng | Video gần như giống hệt nhau, một khuôn mẫu câu chuyện lặp đi lặp lại, nội dung AI sản xuất hàng loạt từ template chung | Đo lường sự lặp lại kịch bản, template tiêu đề và upload hàng loạt trên kênh của bạn |
| [**Reused content**](https://support.google.com/youtube/answer/1311392) | Review, reaction và cảnh quay được chỉnh sửa lại với bình luận của bạn | Biên tập clip với ít lời tường thuật, đọc bài viết của người khác, tải lên gần như nguyên văn. Áp dụng ngay cả khi có sự cho phép | Đo lường tỷ lệ cảnh quay bên ngoài mà bạn không biến đổi, và văn bản đọc nguyên văn từ nguồn |
| [**Unsatisfying or Off-putting Content**](https://support.google.com/youtube/answer/1311392) | Sử dụng AI để minh họa câu chuyện bạn tự sáng tạo | Công thức cảm xúc thao túng, clip AI gây sốc, cảnh quay giả mạo chân thực của người thật hoặc thảm họa | Kiểm tra pitch có góc độ thật và video có thực hiện những gì tiêu đề hứa hẹn; rubric đánh giá cho công thức gây sốc |
| [**AI Personas Related to Sensitive Topics**](https://support.google.com/youtube/answer/1311392) | Avatar AI dẫn chương trình nấu ăn hoặc lịch sử | "Bác sĩ", "luật sư" hoặc "cố vấn tài chính" AI đóng vai chuyên gia thật | Đánh dấu các tuyên bố chuyên gia về sức khỏe, pháp lý, tài chính và chính trị |
| [**AI Disclosure**](https://support.google.com/youtube/answer/14328491) | Hoạt hình phong cách hóa; sự trợ giúp AI với kịch bản, tiêu đề và thumbnail | Nội dung tổng hợp chân thực chưa được tiết lộ; người thật bị làm cho nói những gì họ không nói | Chặn bản cut có nội dung chân thực chưa tiết lộ, giọng nói nhân bản hoặc avatar của người thật không có sự cho phép |
| [**Spam**](https://support.google.com/youtube/answer/2801973) | Upload đều đặn do bạn tự làm | Sản xuất tự động hàng loạt, nội dung scrape, trốn tránh phát hiện, clickbait lừa đảo | Đánh dấu upload đột ngột và mô tả boilerplate; không bao giờ gợi ý cách trốn tránh phát hiện |

YouTube không công bố con số nào cho bất kỳ chính sách nào trong số này: không có phần trăm tương đồng, không có số lượng video, không có giới hạn upload. Ngưỡng của Unslop là riêng của nó, là mở, và được ghi nhãn là ước tính. Bản đồ đầy đủ với các nguồn nằm trong [docs/policy-map.md](../policy-map.md).

## Hai điều nó làm

### 1. Kiểm tra kênh

*"Kênh này có nguy cơ mất quyền kiếm tiền không?"*

```bash
npx unslop-channel check @handle                      # toàn bộ lịch sử upload, không cần key
npx unslop-channel check https://youtu.be/VIDEO_ID    # link video cũng hoạt động
npx unslop-channel check @handle --feed-only          # ~15 video mới nhất, ít request nhất
YOUTUBE_API_KEY=... npx unslop-channel check @handle  # danh sách video từ API chính thức
npx unslop-channel check @handle --transcripts ./transcripts --format html --out report.html
```

Transcript không cần thiết lập gì. Các file của bạn luôn được ưu tiên. Với phần còn lại, Unslop chọn khoảng 12 video trải đều trong toàn bộ lịch sử kênh và đọc phụ đề công khai của chúng: trực tiếp nơi YouTube vẫn phục vụ chúng, nếu không thì từ bảng "Show transcript" của trang video công khai, được mở trong Chrome đã cài trên máy của bạn, ẩn, với profile tạm thời được xóa sau đó. Thêm `--show-browser` để xem, `--no-browser` hoặc `--no-transcripts` để tắt. Khi không thể đọc transcript nào, dòng script nói "Not measured" và tại sao. Nó không bao giờ được báo cáo là "No flags".

| Signal | Lĩnh vực chính sách | Loại |
|---|---|---|
| Title templating | Generic or Repetitive Content | measured |
| Thumbnail giống nhau: một layout được tái sử dụng trên các video | Generic or Repetitive Content | measured |
| Cảnh quay tái sử dụng: cùng những shot trong nhiều video, đo trên preview frame | Reused Content, Generic or Repetitive Content | measured |
| Script repetition: trên transcript của bạn, hoặc trên phụ đề công khai của khoảng 12 video trải đều trong lịch sử | Generic or Repetitive Content | measured |
| Mass-production patterns: upload đột ngột, mô tả boilerplate | Generic or Repetitive Content, Spam policy | measured |
| Expert persona về sức khỏe, pháp lý, tài chính hoặc chính trị | AI Personas Related to Sensitive Topics | hard rule |
| Khiếu nại của người xem trong bình luận công khai (trọng số thấp nhất) | Những gì người xem nói, không phải test chính sách | measured |
| Dấu hiệu của công việc con người thật: nguồn trích dẫn, sửa chữa, trang About. Báo cáo xác định thể loại của kênh (factual, story, music) và chỉ yêu cầu nguồn từ các kênh factual | Bonus; ghi chú trên các kênh factual không có nguồn, không bao giờ trừ điểm | measured |
| Video có thể thay thế, mới lạ, tái sử dụng, công thức cảm xúc, persona, AI disclosure | Nhiều lĩnh vực | judgment |

Bạn có thể dán `@handle`, channel ID (`UC...`), bất kỳ URL kênh nào, hoặc link đến một trong các video của kênh.

Kết quả dẫn đầu với số đếm ("9 of 12 recent titles share one template") và kết luận: **No flags**, **Needs fixing** hoặc **Not enough data** (tiếng Việt: Chưa thấy lỗi, Cần sửa, Chưa đủ dữ liệu). Mỗi rule bị đánh dấu là **High risk** hoặc **Low risk** (Rủi ro cao, Rủi ro thấp), và dòng đầu đếm chúng ("Needs fixing · 1 high risk, 2 low risk"). Rủi ro thấp vẫn cần sửa: nó cho biết bằng chứng và calibration đứng sau phát hiện đến đâu, không có nghĩa là có thể bỏ qua. Chỉ rule do code kiểm tra và đã calibration mới có thể là rủi ro cao. Không có điểm số: trên 59 cặp kênh bị tước quyền kiếm tiền và kênh còn kiếm tiền, ghép theo độ phổ biến, một con số 0-100 không phân biệt được hai nhóm, nên báo cáo dẫn đầu bằng những gì tìm thấy và những gì cần sửa. Kết quả do cờ nghiêm trọng nhất quyết định, không phải trung bình, bởi vì một lĩnh vực chính sách là đủ để mất quyền kiếm tiền. Mỗi rule nói calibration đứng sau nó đến đâu: **Backed by calibration** (mass-production hiện nay), **Early signal** (thumbnail giống nhau), **Policy rule** (expert persona), **Not calibrated yet** (các rule còn lại), hoặc **Being calibrated** (still frame, chỉ được báo cáo). Một signal yếu đứng một mình (tiêu đề, thumbnail, cảnh quay tái sử dụng, khiếu nại người xem) được hiển thị dưới dạng ghi chú và không đặt kết quả: nó chỉ được tính khi script cũng lặp lại, hoặc khi hai signal yếu được đánh dấu cùng nhau. Kênh có ít hơn 5 video nhận "Not measured", không bao giờ "No flags".

YouTube nói rằng các nhà đánh giá của họ có thể tập trung vào các video mới nhất và được xem nhiều nhất của kênh, nên đó là mẫu mà Unslop lấy. Xem [docs/policy-map.md](../policy-map.md) để biết cách mỗi kiểm tra ánh xạ đến chính sách đã công bố, và những gì chưa được biết.

### 2. Video gate

*"Video này có đủ độc đáo để làm không?"* Hỏi ba lần, mỗi lần ở giai đoạn mà chi phí sửa chữa rẻ nhất:

```bash
npx unslop-channel init drafts/my-video           # viết các template có comment
npx unslop-channel check pitch  drafts/my-video   # chủ đề có đáng làm không?
npx unslop-channel check script drafts/my-video   # nội dung có thật và sạch không?
npx unslop-channel check cut    drafts/my-video   # nó có phải của bạn, và sạch để xuất bản?
```

| Giai đoạn | Chặn khi |
|---|---|
| `pitch` | Không có ý tưởng nào được nêu, không có video cạnh tranh nào được liệt kê, hoặc không có lợi thế cụ thể nào so với chúng được nêu tên |
| `script` | Sự kiện không có bảng nguồn, nghiên cứu là một trang bách khoa toàn thư, kịch bản đọc nguyên văn từ nguồn, nó đóng vai bác sĩ hoặc luật sư, hoặc nó là kịch bản trước đó với chủ đề được thay đổi |
| `cut` | Phần lớn thời lượng là cảnh quay bên ngoài không có lời tường thuật, bình luận hoặc chỉnh sửa của riêng bạn, tài liệu bên ngoài không có giấy phép, hình ảnh hoặc giọng nói của người thật được tạo ra mà không có sự cho phép, hoặc nội dung tổng hợp chân thực không được tiết lộ |

Kết quả là **No flags**, **Needs fixing** hoặc **Not enough data**, mỗi phát hiện ghi **High risk** hoặc **Low risk**. Với `--exit-code` lệnh thoát với 0 khi No flags hoặc Not enough data, 1 khi cần sửa và chỉ có rủi ro thấp, 2 khi có phát hiện rủi ro cao, vì vậy nó cũng hoạt động trong CI. Không có cờ đó, một lần chạy hoàn thành luôn thoát 0, và 3 có nghĩa là chính lần chạy đó thất bại. Không có "pass": "No flags" có nghĩa là không có rule nào được kiểm tra kích hoạt, không phải là bảo đảm. Sửa một pitch mất vài phút; sửa video đã render mất một lần render.

## Tại sao bạn có thể tin tưởng kết quả

**Chỉ những gì code đo được.** Bất cứ điều gì có thể đếm được đều được đếm bằng code, và kiểm tra kênh không báo cáo gì khác. Các câu hỏi cần người đánh giá ("video này có thêm gì mới không?") được lên kế hoạch cho phiên bản hosted. Video gate vẫn liệt kê judgment item của riêng nó cho người đánh giá bản nháp, hiển thị tách khỏi các kiểm tra measured.

**Được xây dựng để tránh cảnh báo sai.** Các mẫu bề mặt dễ đọc sai, vì vậy:

- Kênh nơi hầu hết các tiêu đề bắt đầu bằng "Tại sao" pass. Một khung chỉ được tạo bằng các từ chức năng không phải là template; một câu hỏi mỗi video là những gì chính sách cho phép.
- Tiêu đề lặp lại một mình chỉ là một cờ. Chúng chỉ được tính chống lại bạn khi các script đằng sau chúng cũng lặp lại, và chúng được xóa khi các script khác nhau.
- Thumbnail giống nhau cũng chỉ là một cờ, không bao giờ là High risk, và chúng được xóa theo cách tương tự. Cùng một font chữ, màu sắc và logo trên một hình ảnh khác nhau mỗi lần là branding và pass: chỉ những thumbnail gần như cùng một hình ảnh mới được nhóm lại.
- Intro và outro chung được bỏ qua.
- Độ dài video đồng đều được báo cáo và không bao giờ được tính điểm.
- Ký mọi tiêu đề với tên kênh của bạn là branding, không phải template.
- Một link chỉ được tính là nguồn khi nó trỏ đến tài liệu tham khảo bên ngoài cho video đó. Shop, social và "watch next" link, trang web của riêng bạn, và cùng một link dán dưới mọi video không được tính.
- Cảnh quay stock được cấp phép với lời tường thuật của riêng bạn không được tính là tái sử dụng.
- Giọng AI, hình ảnh AI hoặc presenter avatar AI không phải là cờ. Unslop không phải là AI detector; các chính sách là về nội dung, không phải công cụ.
- Chỉ các rule được kiểm tra bằng code mới có thể fail một kênh hoặc chặn một bản nháp. Judgment của người đánh giá có thể đưa ra cảnh báo, không bao giờ chặn.

Mỗi điều trong số này đều có một test với dữ liệu hư cấu trong `test/`.

**Được test dựa trên các ví dụ của chính YouTube.** [`golden/`](../../golden/) giữ một trường hợp hư cấu cho mỗi ví dụ YouTube công bố là được phép (intro và outro giống nhau, series với các nhân vật tái diễn, kênh review sản phẩm, clip trong review phê bình, AI được sử dụng để hình dung câu chuyện của riêng bạn, v.v.). Mỗi trường hợp phải trả về không có cờ, nếu không build thất bại. Các ví dụ không được phép đã công bố mà code có thể kiểm tra, chẳng hạn như "bác sĩ" AI, phải được đánh dấu.

**Được kiểm tra trên các kênh thật.** Unslop đã được chạy trên 10 kênh thật cho đến nay: 9 kênh AI công khai trên ba phong cách (presenter avatar AI, video do AI tạo ra, và cảnh quay stock hoặc tái sử dụng) và 1 kênh của chúng tôi. Kiểm tra phiên bản 0.1.1 không phát hiện cảnh báo sai mới. Kiểm tra thumbnail trong phiên bản 0.2.0 được thử trên thêm 54 kênh công khai, do AI tạo và trên camera: không kênh nào đạt đến cờ, nhóm thumbnail giống nhau lớn nhất là 5 trong 15, và một kênh trên camera sử dụng một layout thương hiệu cho mọi thumbnail vẫn ở mức 3 trong 15. Các kênh không được nêu tên ở đây, bởi vì báo cáo là cho chủ sở hữu kênh chứ không phải phán quyết công khai về công việc của người khác.

**Nó cho bạn biết khi không có gì sai.** Nếu không có rule nào kích hoạt, báo cáo nói "No flags" và dừng lại. Nó không bịa ra các sửa chữa để trông hữu ích.

**Nó trích dẫn, nó không đoán.** Mọi phát hiện đều nêu tên các video, tiêu đề hoặc dòng mà nó đếm. Nó không bao giờ đoán xem AI có tạo ra thứ gì đó không.

**Ngưỡng mở.** `npx unslop-channel explain` in ra cách mỗi signal được tính toán, ngưỡng của nó và các cảnh báo sai đã biết của nó. Ghi đè bất kỳ ngưỡng nào cho mỗi kênh trong `unslop.config.yaml`.

**Trung thực về bằng chứng.** YouTube không công bố ngưỡng số nào, vì vậy mọi ngưỡng ở đây là của chúng tôi và được ghi nhãn theo cách đó. `explain` cũng nêu rõ cơ sở trong chính sách đã công bố mạnh đến mức nào cho mỗi signal: mạnh cho script repetition, yếu cho title pattern.

**Trung thực về giới hạn.** Báo cáo nói "alignment với chính sách đã công bố". Nó không bao giờ nói "an toàn" hoặc "xác suất bị tước kiếm tiền". Chỉ YouTube quyết định kiếm tiền hóa, và "No flags" không phải là bảo đảm.

## Sử dụng từ agent của bạn

Các skill chứa quy trình; engine thực hiện tính điểm.

Cách nhanh nhất là dán điều này vào agent của bạn và để nó thực hiện cài đặt:

```text
Install the channel-check and video-gate skills from https://github.com/nhule9279/unslop-channel, then check my channel @yourchannel.
```

<details>
<summary><strong>Claude Code</strong></summary>

```text
/plugin marketplace add nhule9279/unslop-channel
/plugin install unslop-channel@unslop
```

Cài đặt các skill `channel-check` và `video-gate` cùng với MCP server.

</details>

<details>
<summary><strong>Codex, Grok, Cursor, Gemini CLI và các agent khác đọc Agent Skills</strong></summary>

```bash
npx skills@latest add nhule9279/unslop-channel
```

Các skill gọi CLI thông qua `npx`, vì vậy không cần gì khác.

Mỗi skill là một thư mục đơn giản với `SKILL.md`, vì vậy sao chép cũng hoạt động. Ví dụ Grok Build đọc `~/.grok/skills/` và `~/.agents/skills/`:

```bash
git clone https://github.com/nhule9279/unslop-channel && cp -r unslop-channel/skills/* ~/.agents/skills/
```

</details>

<details>
<summary><strong>Bất kỳ MCP client nào</strong></summary>

```json
{
  "mcpServers": {
    "unslop-channel": { "command": "npx", "args": ["-y", "unslop-channel", "mcp"] }
  }
}
```

Tools: `audit_channel`, `check_video_draft`, `compare_scripts`, `explain_signal`. Tất cả read-only.

Server được liệt kê trên [Glama](https://glama.ai/mcp/servers/nhule9279/unslop-channel), nơi bạn có thể duyệt các tool và điểm chất lượng của nó trước khi cài đặt, và trên MCP Registry chính thức là `io.github.nhule9279/unslop-channel`.

</details>

Sau đó hỏi: *"Check my channel @handle"* hoặc *"Run the script gate on drafts/my-video"*.

Để agent của bạn chạy gate mà không cần được yêu cầu, dán [examples/AGENTS-snippet.md](../../examples/AGENTS-snippet.md) vào production repo của bạn.

## Tiện ích trình duyệt

Cùng một lần kiểm tra, trên Chrome, Edge và Firefox, khi bạn không muốn dùng terminal. Nút trên thanh công cụ mở side panel (sidebar trên Firefox). Trên trang kênh hoặc trang video YouTube, **Check this channel** chạy kiểm tra ngay trong trình duyệt của bạn. Báo cáo khớp với CLI trên cùng dữ liệu. Tiện ích chỉ đọc: không đăng bài, không thích, không bình luận, không đăng nhập, và request được gửi với cookie bị bỏ qua.

Không có gì được tải lên. Không có tài khoản, không có telemetry. YouTube Data API key là tùy chọn, lưu ở trang options của tiện ích. Key chỉ nằm trong local storage của tiện ích và chỉ được gửi tới API chính thức, giống như `YOUTUBE_API_KEY` của CLI. Để trống thì tiện ích đọc trang công khai. **Clear data** xóa key, báo cáo đã lưu và cache. **Download Markdown** và **Download JSON** lưu báo cáo đúng hai định dạng của CLI.

Bản này chưa lên store. Hai file zip được đính kèm [GitHub release](https://github.com/nhule9279/unslop-channel/releases) khi một phiên bản được phát hành. Bạn cũng có thể tự build cùng thư mục:

```bash
npm run build:extension
```

Lệnh này ghi `dist-extension/chromium/` (Chrome và Edge), `dist-extension/firefox/` (Firefox), và hai file zip cạnh đó: `unslop-channel-chromium.zip` và `unslop-channel-firefox.zip`. Mỗi file zip có `manifest.json` ở thư mục gốc. Bước tạo zip cần `python3` và module `zipfile` trong thư viện chuẩn. Hai thư mục giải nén được ghi trước bước zip.

### Chrome và Edge

1. Tải `unslop-channel-chromium.zip` từ GitHub release, hoặc dùng thư mục `dist-extension/chromium/` sau khi build.
2. Giải nén. `manifest.json` nằm ngay trong thư mục đó, không nằm trong một thư mục con.
3. Mở `chrome://extensions` trên Chrome, hoặc `edge://extensions` trên Edge.
4. Bật **Developer mode**. Chrome và Edge cảnh báo rằng tiện ích cài theo cách này không đến từ Chrome Web Store hay Edge Add-ons, và tiện ích ở Developer mode có thể gây hại. Cảnh báo đó là bình thường khi cài bằng tay. Unslop chỉ xin đọc YouTube, máy chủ ảnh của YouTube và, khi bạn đặt key, `www.googleapis.com`, cùng bộ nhớ của chính tiện ích.
5. Bấm **Load unpacked** và chọn thư mục đã giải nén.
6. Mở một trang kênh hoặc video YouTube rồi bấm nút Unslop. Side panel mở ra.

### Firefox

1. Tải `unslop-channel-firefox.zip` từ GitHub release, hoặc dùng thư mục `dist-extension/firefox/` sau khi build.
2. Giải nén nếu bạn muốn dùng thư mục. Firefox cũng nhận chính file zip.
3. Mở `about:debugging#/runtime/this-firefox`.
4. Bấm **Load Temporary Add-on** và chọn `manifest.json` trong thư mục đã giải nén, hoặc chọn file zip.
5. Mở một trang kênh hoặc video YouTube rồi mở sidebar Unslop từ nút trên thanh công cụ hoặc menu sidebar.

Add-on tạm của Firefox bị gỡ khi Firefox khởi động lại. Hãy tải lại sau mỗi lần khởi động lại. Đó là cách add-on tạm hoạt động.

Firefox không cấp quyền truy cập trang lúc cài. Trước lần kiểm tra đầu tiên, mở Add-ons Manager (`about:addons`), chọn Unslop, mở **Permissions**, và cho phép `www.youtube.com`, `youtu.be`, `i.ytimg.com` và `www.googleapis.com`. Khi chưa cho phép, **Check this channel** không đọc được kênh.

## Dữ liệu của bạn

- Mọi thứ chạy local. Không có gì được upload, và không có telemetry.
- Không có key, các request mạng chỉ đến `youtube.com` và image host của YouTube `i.ytimg.com`. Từ `youtube.com`: feed công khai của kênh, trang playlist upload công khai của nó (toàn bộ lịch sử upload), và, chỉ cho các video được lấy mẫu (20 mới nhất cộng 10 được xem nhiều nhất theo mặc định), trang video công khai và trang đầu tiên của các bình luận của nó. Từ `i.ytimg.com`: thumbnail công khai của mỗi video, và cho các video được lấy mẫu các preview frame nhỏ mà YouTube hiển thị trên thanh tiến trình. Hình ảnh được rút gọn thành hash 64-bit trong bộ nhớ và không được lưu. Không có video hoặc audio nào được tải xuống và tác giả bình luận không được đọc.
- Transcript: cho khoảng 12 video trải đều trong lịch sử, Unslop đọc văn bản phụ đề công khai. Khi YouTube chỉ phục vụ phụ đề cho trình duyệt, nó khởi động Google Chrome được cài trên máy của bạn, ẩn, với profile tạm thời mới, mở trang video công khai trên `youtube.com`, nhấn nút "Show transcript" của chính trang và đọc văn bản. Profile Chrome của riêng bạn, tab, cookie và tài khoản không bao giờ được mở, không có gì được đăng nhập, và profile tạm thời được xóa khi lần chạy kết thúc. Unslop không giả mạo token xác minh, sử dụng proxy hoặc giả vờ là ứng dụng khác. Nếu Chrome không được cài đặt hoặc YouTube yêu cầu kiểm tra, báo cáo nói script không được đo; `--show-browser` mở cửa sổ để bạn có thể tự trả lời kiểm tra.
- Transcript được fetch được lưu dưới dạng file text, và hash 64-bit của preview frame dưới dạng file JSON nhỏ (không bao giờ là hình ảnh), trong thư mục cache trên máy của bạn (`~/.cache/unslop-channel`, hoặc `UNSLOP_CACHE_DIR`) để lần chạy tiếp theo chỉ đọc video mới. Xóa thư mục bất cứ lúc nào, hoặc pass `--no-cache`.
- Ngoài feed, những lần đọc trang này nằm ngoài API chính thức. Chúng được nhịp độ từng cái một, không bao giờ thử lại, và dừng lại khi bị từ chối lần đầu tiên, sau đó báo cáo nêu rõ. Tắt chúng với `--no-history`, `--no-frames`, `--no-comments`, `--no-transcripts` (hoặc chỉ route Chrome với `--no-browser`), hoặc tất cả cùng lúc với `--feed-only`, hoặc mãi mãi với `fetch:` trong `unslop.config.yaml`.
- Một snapshot đã lưu (lệnh `snapshot`) giữ hash frame, văn bản bình luận và transcript đã được đọc. Với `@handle` hoặc link video, một request bổ sung đọc trang công khai đó để tìm channel ID; channel ID không cần tra cứu. Lần đọc trang này nằm ngoài API chính thức. Nếu điều đó quan trọng với bạn, truyền channel ID hoặc đặt API key.
- Với `YOUTUBE_API_KEY`, danh sách video đến từ YouTube Data API chính thức trên `googleapis.com`. Thumbnail, preview frame và bình luận được đọc như trên trừ khi bị tắt. Key được đọc từ environment và không bao giờ được ghi vào đĩa. Chạy `npx unslop-channel setup` để có hướng dẫn từng bước về key miễn phí.
- Gate đọc các file local và hoàn toàn không cần mạng.
- Tiện ích trình duyệt giữ API key tùy chọn, báo cáo gần nhất và cache trong local storage của tiện ích. Clear data xóa sạch bộ nhớ đó. Không có gì từ đó được tải lên.
- Read-only: Unslop không bao giờ post, chỉnh sửa hoặc thay đổi bất cứ điều gì trên kênh.

## Nó sẽ không làm gì

- Tạo video, kịch bản, giọng nói hoặc thumbnail.
- "Nhân hóa" kịch bản để vượt qua AI detector. Mọi sửa chữa được đề xuất đều thêm giá trị thật: nguồn, góc độ mới, cảnh quay gốc, tiết lộ trung thực.
- Tải xuống video hoặc audio, đăng nhập vào tài khoản, giả mạo token xác minh, xoay proxy hoặc giả vờ là ứng dụng khác. Phụ đề được đọc theo cách người xem đọc chúng: từ trang công khai, trong trình duyệt thật trên máy của bạn. Khi điều đó bị từ chối, Unslop dừng lại và nói như vậy.
- Dự đoán doanh thu, RPM hoặc khả năng viral.

## Cách nó được xây dựng

```text
ingest  ->  checks  ->  result  ->  report
```

- `src/ingest/` đọc một kênh (feed và trang công khai, Data API, hoặc snapshot JSON) và các file nháp.
- `src/checks/` và `src/gate/` là các pure function nhỏ: data vào, result và evidence ra. Không có mạng, không có model.
- `src/channel.ts` và `src/gate/index.ts` kết hợp chúng: signal tệ nhất thắng (cờ tiêu đề hoặc thumbnail đơn lẻ chỉ là ghi chú), ba sửa chữa hàng đầu được xếp hạng.
- `src/report.ts` render Markdown, JSON hoặc trang HTML tự chứa.
- `src/cli.ts` và `src/mcp.ts` là các shell mỏng trên cùng các function.
- `skills/` giữ hai quy trình `SKILL.md` và các judgment rubric của chúng.

```bash
git clone https://github.com/nhule9279/unslop-channel && cd unslop-channel
npm install
npm test          # Node 22.18+ (các test chạy TypeScript trực tiếp)
npm run build
```

## Lộ trình

Kế hoạch được sắp xếp nằm trong [ROADMAP.md](../../ROADMAP.md), và các yêu cầu đằng sau nó nằm trong [docs/PRD.md](../PRD.md).

- [x] v0.1: engine, CLI, MCP server, skill `channel-check` và `video-gate`
- [x] Golden set được xây dựng từ các ví dụ được phép và không được phép đã công bố của YouTube
- [x] Avatar AI presenter trong cut gate
- [x] Thumbnail similarity (perceptual hashing)
- [x] Toàn bộ lịch sử upload, cảnh quay tái sử dụng từ preview frame, khiếu nại người xem, tất cả không cần key
- [ ] Evidence pack export cho đơn đăng ký và kháng cáo Partner Program
- [ ] Skill `fix-plan`: biến báo cáo kênh thành kế hoạch cho mười video tiếp theo
- [ ] Policy change watch
- [ ] Hosted MCP cho các ứng dụng chat không có terminal, dưới dạng dịch vụ trả phí. CLI, MCP server và các skill vẫn miễn phí và mã nguồn mở
- [ ] Dataset mở về kết quả và kết cục, chỉ opt-in

## Prior art

Unslop mượn ý tưởng, không phải văn bản, từ các dự án anti-slop khác: audit trước khi thay đổi bất cứ điều gì và nói như vậy khi công việc đã tốt ([heydamir/unslop](https://github.com/heydamir/unslop)), hard rule chặn so với judgment chỉ tư vấn ([Nutlope/hallmark](https://github.com/Nutlope/hallmark)), trích dẫn mỗi mẫu tìm thấy thay vì đoán ai viết nó ([petergyang/no-ai-slop](https://github.com/petergyang/no-ai-slop)), detector xác định không có model và không có key ([pbakaus/impeccable](https://github.com/pbakaus/impeccable)), và bộ lọc loại bỏ vấn đề mà không ra lệnh phong cách ([miqdadbadjuber/anti-slop](https://github.com/miqdadbadjuber/anti-slop)).

## Đóng góp

Bạn nhận được cờ mà bạn nghĩ là sai? Mở [wrong call report](https://github.com/nhule9279/unslop-channel/issues/new?template=wrong-call.md). Các wrong call được xác nhận trở thành test fixture.

Nơi an toàn nhất để bắt đầu là các fixture channel phơi bày cảnh báo sai, ngưỡng, rubric wording và bản dịch. Xem [CONTRIBUTING.md](../../CONTRIBUTING.md).

## Giấy phép

Code: [Apache-2.0](../../LICENSE). Rubric trong `skills/*/references/`: CC BY 4.0.

Không liên kết với YouTube hay Google, và không được YouTube hay Google xác nhận hoặc tài trợ. Các kênh, video và nguồn ví dụ trong repository này là hư cấu.
