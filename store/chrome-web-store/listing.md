# Chrome Web Store listing: Unslop Channel Check

Everything to paste into the Chrome Web Store Developer Dashboard for version 0.6.3. The images in this folder are made from the built extension by `scripts/store-shots.mjs`; the reports in them come from the two fictional example channels in `examples/channels/`.

Package to upload: `unslop-channel-chromium.zip` from the [v0.6.3 release](https://github.com/udify-hq/unslop-channel/releases/tag/v0.6.3) (`manifest.json` at the zip root).

## Account

Publish from Udify LLC's Chrome Web Store developer account, with **Udify** as the publisher name. The account's contact email must be verified, and as a company the account will likely be declared a **trader** under the EU Digital Services Act, which shows the company's address, email and phone on the listing.

## Store listing tab

**Name** (from the manifest): Unslop Channel Check

**Summary** (from the manifest, 132 characters max): Check your YouTube channel against published monetization policies

**Category**: Tools (under Productivity) if offered; otherwise Developer Tools.

**Language**: English. Add Vietnamese as a second listing language with the description below.

### Description (English)

```
Unslop Channel Check reads a YouTube channel and tells you which of YouTube's published monetization policies it may be at risk on, before a reviewer does. It is built for faceless and AI-assisted channels, and for anyone who wants a second look at their own channel.

How it works
• Open a YouTube channel or one of its videos, click the Unslop button, and press "Check this channel" in the side panel.
• The panel answers first, in plain words: whether the channel needs fixing, and what to fix first.
• Each rule gets one status, such as "High risk · Fix first", "Low risk · Worth fixing" or "Not checked · Try again". A check that is still new says so.
• Every finding names the videos behind it, with a plain-language fix.
• Switch the result between English and Vietnamese. Download it as Markdown or JSON, or open the full report in a tab.

What it checks
Title templating, look-alike thumbnails, script repetition, mass-production patterns (upload bursts, missing descriptions), expert personas on sensitive topics, and signs of real human work. Results are computed by code, not by an AI model, and are the same as the open-source command line tool for the same data.

Private by design
• No account, no server, no telemetry. Nothing is uploaded to the developer.
• Requests go only to YouTube (and to the official YouTube Data API if you add your own optional key).
• To read transcripts, the check opens each sampled video (about 12) in a muted background tab, one at a time, then closes it. If you are signed in to YouTube, those videos may appear in your watch history.
• "Clear data" deletes the saved key, report and cache.

What it is not
Unslop is not affiliated with or endorsed by YouTube or Google. It cannot see your YouTube Studio, your revenue or YouTube's internal decisions, and a clean result is not a promise of monetization. Use it to find what to fix, and read the published policies themselves.

Open source (Apache-2.0): https://github.com/udify-hq/unslop-channel
```

### Mô tả (Tiếng Việt)

```
Unslop Channel Check đọc một kênh YouTube và cho biết kênh có thể gặp rủi ro ở chính sách kiếm tiền nào trong các chính sách YouTube đã công bố, trước khi người duyệt của YouTube nhìn thấy. Tiện ích dành cho kênh không lộ mặt, kênh có dùng AI, và bất kỳ ai muốn xem lại kênh của mình.

Cách dùng
• Mở một kênh YouTube hoặc một video của kênh, bấm nút Unslop, rồi bấm "Check this channel" trong bảng bên cạnh.
• Bảng trả lời trước, bằng lời dễ hiểu: kênh có cần sửa không, và nên sửa gì trước.
• Mỗi quy tắc có một nhãn trạng thái, ví dụ "Rủi ro cao · Sửa trước", "Rủi ro thấp · Nên sửa" hoặc "Chưa kiểm được · Thử lại". Mục nào còn mới thì ghi rõ.
• Mỗi phát hiện kèm các video làm căn cứ và cách sửa bằng lời dễ hiểu.
• Chuyển kết quả giữa tiếng Anh và tiếng Việt. Tải về dạng Markdown hoặc JSON, hoặc mở báo cáo đầy đủ trong một tab.

Tiện ích kiểm tra gì
Tiêu đề theo khuôn, hình thu nhỏ na ná nhau, kịch bản lặp lại, dấu hiệu sản xuất hàng loạt (đăng dồn dập, thiếu mô tả), nhân vật chuyên gia ở chủ đề nhạy cảm, và dấu hiệu công sức thật của con người. Kết quả do mã tính, không phải do mô hình AI đoán, và giống công cụ dòng lệnh mã nguồn mở với cùng dữ liệu.

Riêng tư ngay từ thiết kế
• Không tài khoản, không máy chủ, không thu thập số liệu sử dụng. Không gửi gì cho nhà phát triển.
• Chỉ gửi yêu cầu tới YouTube (và tới YouTube Data API chính thức nếu bạn tự thêm khóa API, không bắt buộc).
• Để đọc phụ đề, tiện ích mở từng video mẫu (khoảng 12 video) trong một tab nền đã tắt tiếng, lần lượt từng tab, rồi đóng lại. Nếu bạn đang đăng nhập YouTube, các video đó có thể xuất hiện trong lịch sử xem.
• Nút "Clear data" xóa khóa đã lưu, báo cáo và bộ nhớ đệm.

Tiện ích không phải là
Unslop không liên kết với và không được YouTube hay Google bảo trợ. Tiện ích không xem được YouTube Studio, doanh thu hay quyết định nội bộ của YouTube, và kết quả sạch không phải lời hứa được bật kiếm tiền. Hãy dùng nó để biết cần sửa gì, và đọc chính các chính sách đã công bố.

Mã nguồn mở (Apache-2.0): https://github.com/udify-hq/unslop-channel
```

### Graphic assets

| Field | File |
|---|---|
| Store icon (128×128) | `extension/icons/icon-128.png` |
| Screenshot 1 | `screenshot-1-flagged-light.png` |
| Screenshot 2 | `screenshot-2-full-report-light.png` |
| Screenshot 3 | `screenshot-3-clean-dark.png` |
| Screenshot 4 | `screenshot-4-vietnamese-dark.png` |
| Screenshot 5 | `screenshot-5-private-dark.png` |
| Small promo tile (440×280) | `promo-small-440x280.png` |
| Marquee promo tile (1400×560) | `promo-marquee-1400x560.png` |

All screenshots are 1280×800 PNG.

### Additional fields

- **Homepage URL**: https://github.com/udify-hq/unslop-channel
- **Support URL**: https://github.com/udify-hq/unslop-channel/issues
- **Mature content**: off

## Privacy practices tab

### Single purpose

```
Check the YouTube channel open in the current tab against YouTube's published monetization policies, and show the result in the browser's side panel.
```

### Permission justifications

**storage**
```
Keeps the user's optional YouTube Data API key, the last report, the chosen report language and a cache of pages already read, in local storage on the user's computer only. "Clear data" in the side panel deletes all of it.
```

**sidePanel**
```
The extension's whole interface is a side panel: the toolbar button opens it next to the YouTube page, where the user starts the check and reads the result.
```

**Host permissions** (www.youtube.com, youtu.be, i.ytimg.com, www.googleapis.com)
```
www.youtube.com and youtu.be: read the address of the active YouTube tab to know which channel to check, read the channel's public pages (video list, transcripts, comments), and run the content script that sends YouTube's own "next page" requests from a youtube.com tab and presses "Show transcript" in the background tab the extension opens for each sampled video. i.ytimg.com: download the public video thumbnails to compare them. www.googleapis.com: used only when the user saves their own YouTube Data API key, to list the channel's videos through the official API. No other site is accessed.
```

**Content script** (if asked separately)
```
page-relay.js runs on www.youtube.com only. It answers messages from this extension alone (sender id is checked): it sends YouTube's own youtubei "browse" and "next" requests from the youtube.com page, without cookies, and on a video tab the extension opened it presses "Show transcript" and returns the lines. It reads nothing else on the page and changes nothing.
```

### Remote code

Choose **No, I am not using remote code.** Every script ships in the package; the only WebAssembly module (`webp_dec.wasm`, a WebP decoder for thumbnails) is in the package too, which is why the CSP has `wasm-unsafe-eval`.

### Data usage

Tick:
- **Website content**: channel titles, descriptions, transcripts, comments and thumbnails read from YouTube to compute the check. Processed and cached on the user's computer only.
- **Authentication information**: the user's optional YouTube Data API key, stored locally and sent only to www.googleapis.com.

Leave the other categories unticked (personally identifiable information, health, financial and payment, personal communications, location, web history, user activity). The extension reads the address of the active tab only to find the channel on a YouTube page, does not keep a history of pages, and records no clicks or keystrokes.

Tick all three certifications:
- I do not sell or transfer user data to third parties, outside of the approved use cases.
- I do not use or transfer user data for purposes that are unrelated to my item's single purpose.
- I do not use or transfer user data to determine creditworthiness or for lending purposes.

**Privacy policy URL**: https://github.com/udify-hq/unslop-channel/blob/main/PRIVACY.md

## Distribution tab

- **Visibility**: Public (or Unlisted first, to install it from the store link and test before anyone can find it).
- **Regions**: All regions.
- **Payment**: Free.
