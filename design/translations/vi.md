# Vietnamese report text: review table

For the maintainer's review of `src/messages/vi.ts` (issue #98, plan step 3). The pull request merges only after this review.

How to review: read the Vietnamese column. The wording was edited on 2026-12-08 by a native-speaker pass for natural, creator-style Vietnamese. Mark a row that reads wrong or unnatural with a comment on the pull request, or write the wording you want; the catalog changes, nothing else does.

## Glossary

| English | Vietnamese | Note |
|---|---|---|
| No flags | Chưa thấy lỗi | agreed 2026-12-08 |
| Needs fixing | Cần sửa | agreed 2026-12-08 (#107) |
| Not enough data | Chưa đủ dữ liệu | agreed 2026-12-08 (#107) |
| High risk / Low risk | Rủi ro cao / Rủi ro thấp | agreed 2026-12-08 (#107) |
| Fix first: … / Fix these first | Sửa trước: … / Sửa những điều này trước | agreed 2026-12-08 (#107) |
| Not measured / Not checked | Chưa đo / Chưa kiểm tra | |
| measured / hard rule / judgment | đo bằng code / quy tắc cứng / cần người đánh giá | |
| transcript | transcript | kept: common usage among creators |
| thumbnail | thumbnail | kept in English: the word creators use (was "hình thu nhỏ", YouTube Studio's term) |
| stock phrase | cụm từ sáo mòn | |
| draft / pitch / cut | bản nháp / ý tưởng (đề xuất) / bản dựng | |
| monetization | kiếm tiền | |
| YouTube policy names | Vietnamese, with the English name in brackets the first time | e.g. Nội dung dùng lại (Reused Content) |

Flags, config names and file names (`--transcripts`, `maxDistance`, `pitch.yaml`) stay as they are. No entry uses a promise word (an tâm, đảm bảo, chắc chắn, an toàn tuyệt đối, cam kết); a test checks this.


## Verdicts and fixed terms (34)

| Key | English | Vietnamese |
|---|---|---|
| `verdict.noFlags` | No flags | Chưa thấy lỗi |
| `verdict.needsFixing` | Needs fixing | Cần sửa |
| `verdict.notEnoughData` | Not enough data | Chưa đủ dữ liệu |
| `severity.high` | High risk | Rủi ro cao |
| `severity.low` | Low risk | Rủi ro thấp |
| `result.counts` | {high} high risk, {low} low risk | {high} rủi ro cao, {low} rủi ro thấp |
| `result.countsHigh` | {high} high risk | {high} rủi ro cao |
| `result.countsLow` | {low} low risk | {low} rủi ro thấp |
| `result.fixFirstLine` | Fix first: {finding} | Sửa trước: {finding} |
| `verdict.info` | Info | Thông tin |
| `verdict.notMeasured` | Not measured | Chưa đo |
| `verdict.notChecked` | Not checked | Chưa kiểm tra |
| `common.needsVideos` | Needs at least {min} videos; found {n}. | Cần ít nhất {min} video; mới có {n}. |
| `common.or` |  or  |  hoặc  |
| `common.and` |  and  |  và  |
| `kind.measured` | measured | đo bằng code |
| `kind.hardRule` | hard rule | quy tắc cứng |
| `kind.judgment` | judgment | cần người đánh giá |
| `calib.backed` | Backed by calibration | Có hiệu chỉnh ủng hộ |
| `calib.early` | Early signal | Dấu hiệu ban đầu |
| `calib.policyRule` | Policy rule | Quy tắc theo chính sách |
| `calib.notYet` | Not calibrated yet | Chưa hiệu chỉnh |
| `calib.beingCalibrated` | Being calibrated | Đang hiệu chỉnh |
| `judg.notAnswered` | Not answered | Chưa trả lời |
| `judg.reviewer` | Reviewer | Người duyệt |
| `judg.agent` | Agent's judgment | Đánh giá của trợ lý AI |
| `judg.reviewerNamed` | Reviewer ({who}) | Người duyệt ({who}) |
| `judg.yes` | Yes | Có |
| `judg.no` | No | Không |
| `judg.unsure` | Unsure | Chưa rõ |
| `stage.pitch` | Pitch | Ý tưởng |
| `stage.script` | Script | Kịch bản |
| `stage.cut` | Cut | Bản dựng |
| `stage.idea` | Idea | Ý tưởng |

## Channel report (199)

| Key | English | Vietnamese |
|---|---|---|
| `policy.repetitive` | Generic or Repetitive Content | Nội dung chung chung hoặc lặp lại (Generic or Repetitive Content) |
| `titles.title` | Title templating | Tiêu đề theo khuôn |
| `titles.dupeDetail` | same title as another video | trùng tiêu đề với một video khác |
| `titles.whatSmall` | fall into {n} small title templates | thuộc {n} khuôn tiêu đề nhỏ |
| `titles.whatPhrase` | repeat the phrase "{phrase}" | lặp lại cụm "{phrase}" |
| `titles.whatOne` | share one template | dùng chung một khuôn |
| `titles.onlyDupes` | {k} of {n} recent videos have exactly the same title as another one. | {k} trong {n} video gần đây có tiêu đề giống hệt một video khác. |
| `titles.none` | No title template is shared by three or more recent videos. | Không có khuôn tiêu đề nào lặp lại ở từ ba video gần đây trở lên. |
| `titles.below` | {k} of {n} recent titles {what}, below the threshold. | {k} trong {n} tiêu đề gần đây {what}, dưới ngưỡng. |
| `titles.corroborated` | {k} of {n} recent titles {what}, and the scripts behind them also repeat. | {k} trong {n} tiêu đề gần đây {what}, và kịch bản của các video đó cũng lặp lại. |
| `titles.scriptsDiffer` | {k} of {n} recent titles {what}, but the scripts behind them differ. A consistent title format is allowed. | {k} trong {n} tiêu đề gần đây {what}, nhưng kịch bản của các video đó khác nhau. Đặt tiêu đề theo một kiểu thống nhất là được phép. |
| `titles.flagOnly` | {k} of {n} recent titles {what}. This is only a flag: supply transcripts to check whether the videos themselves repeat. | {k} trong {n} tiêu đề gần đây {what}. Đây chỉ là dấu hiệu: hãy thêm transcript để xem bản thân các video có lặp lại không. |
| `titles.dupeNote` | {k} videos have exactly the same title as another one. | {k} video có tiêu đề giống hệt một video khác. |
| `titles.fix` | Give each video its own question or claim in the title, and make sure the script is not the same outline with the subject swapped. Run the check again with transcripts to confirm. | Cho mỗi video một câu hỏi hoặc một luận điểm riêng ngay trong tiêu đề, và đừng để kịch bản chỉ là cùng một dàn ý thay chủ đề. Chạy lại kiểm tra kèm transcript để xác nhận. |
| `policy.sensitivePersona` | AI Personas Related to Sensitive Topics | Nhân vật AI về chủ đề nhạy cảm (AI Personas Related to Sensitive Topics) |
| `persona.title` | Expert persona on sensitive topics | Đóng vai chuyên gia về chủ đề nhạy cảm |
| `persona.skippedHost` | Skipped: the channel config says a real, credentialed person hosts this channel. | Bỏ qua: cấu hình kênh ghi rằng người dẫn kênh là người thật, có bằng cấp chuyên môn. |
| `persona.detail` | {topics} topic with the wording "{wording}" | chủ đề {topics}, có câu "{wording}" |
| `persona.topic.health` | health | sức khỏe |
| `persona.topic.legal` | legal | pháp luật |
| `persona.topic.finance` | finance | tài chính |
| `persona.topic.politics` | politics | chính trị |
| `persona.none` | No video pairs a sensitive topic with a claim of professional authority. | Không video nào vừa nói về chủ đề nhạy cảm vừa tự nhận là chuyên gia. |
| `persona.hits` | {n} video(s) pair a health, legal, financial or political topic with a claim of professional authority. | {n} video vừa nói về sức khỏe, pháp luật, tài chính hoặc chính trị vừa tự nhận là chuyên gia. |
| `persona.fix` | Remove the expert framing unless a real, named and credentialed person presents the video. Cite the professionals and sources instead of speaking as one. | Bỏ cách xưng là chuyên gia, trừ khi người dẫn video là người thật, có nêu tên và có bằng cấp chuyên môn. Thay vì nói như thể mình là chuyên gia, hãy trích lời chuyên gia và dẫn nguồn. |
| `policy.viewers` | Several (what viewers say, not a policy test) | Nhiều mục (ý kiến người xem, không phải phép kiểm tra theo chính sách) |
| `comments.title` | Viewer complaints | Người xem phàn nàn |
| `comments.off` | Comments are turned off on {k} of {n} videos read. | {k} trong {n} video đã đọc đang tắt bình luận. |
| `comments.needs` | Needs at least 5 videos with 5 or more public comments; read {n}. | Cần ít nhất 5 video, mỗi video có từ 5 bình luận công khai trở lên; mới đọc được {n}. |
| `comments.quote` | a viewer wrote: "{text}" | một người xem viết: "{text}" |
| `comments.kind.ai` | made by AI | làm bằng AI |
| `comments.kind.reupload` | reuploaded or copied | đăng lại hoặc sao chép |
| `comments.kind.same` | the same every time | video nào cũng giống nhau |
| `comments.kind.misleading` | misleading title | tiêu đề gây hiểu lầm |
| `comments.mostCommon` | Most common: {list}. | Hay gặp nhất: {list}. |
| `comments.summary` | {k} of {n} videos have {min} or more viewer comments that complain, out of {total} comments read. | {k} trong {n} video có từ {min} bình luận phàn nàn trở lên, trong tổng số {total} bình luận đã đọc. |
| `comments.notProof` | These are viewers' words, not proof. | Đây là lời người xem, không phải bằng chứng. |
| `comments.fix` | Read the quoted comments and decide whether viewers have a point. Where they do, fix the cause: a source for the claim, a title the video keeps, footage of your own. Do not delete or hide the comments. | Đọc các bình luận được trích và tự xét xem người xem nói có đúng không. Chỗ nào đúng thì sửa tận gốc: dẫn nguồn cho nhận định, đặt tiêu đề đúng với những gì video có, dùng cảnh quay của chính bạn. Đừng xóa hay ẩn bình luận. |
| `policy.reusedRepetitive` | Reused Content; Generic or Repetitive Content | Nội dung dùng lại (Reused Content); Nội dung chung chung hoặc lặp lại |
| `footage.title` | Reused footage | Cảnh quay dùng lại |
| `footage.needs` | Needs preview frames of at least 5 videos; read {n}. | Cần khung hình xem trước của ít nhất 5 video; mới đọc được {n}. |
| `footage.detail` | {pct}% of its frames also appear in another video | {pct}% khung hình của video này cũng xuất hiện trong một video khác |
| `footage.below` | On average {pct}% of a video's frames also appear in another video of the channel, below the threshold. | Trung bình {pct}% khung hình của mỗi video cũng xuất hiện trong một video khác của kênh, dưới ngưỡng. |
| `footage.flagged` | On average {pct}% of a video's frames also appear in another video of the channel, and {k} of {n} videos are more than half shared footage. | Trung bình {pct}% khung hình của mỗi video cũng xuất hiện trong một video khác của kênh, và {k} trong {n} video có hơn một nửa là cảnh quay dùng chung. |
| `footage.fix` | Build each video from footage or pictures made or chosen for it. Where the same clips must return, change what is said over them and say why they are shown again. Start with the videos listed as evidence. | Dựng mỗi video bằng cảnh quay hoặc hình ảnh được làm hay chọn riêng cho video đó. Nếu buộc phải dùng lại cùng một đoạn, hãy đổi phần lời đi kèm và nói rõ vì sao chiếu lại. Bắt đầu từ các video được liệt kê làm bằng chứng. |
| `genre.bySetting` | set with --genre or channel.genre in the config | đặt bằng --genre hoặc channel.genre trong cấu hình |
| `genre.byCategory` | YouTube category {names} on {k} of {n} sampled videos | danh mục YouTube {names} ở {k} trong {n} video trong mẫu |
| `genre.byText` | words like {words} in {k} of {n} sampled videos | các từ như {words} ở {k} trong {n} video trong mẫu |
| `genre.none` | neither the YouTube categories nor the words in the videos point to one genre | cả danh mục YouTube lẫn câu chữ trong video đều không chỉ rõ một thể loại nào |
| `genre.creditHint` | Credit outside footage in the description (source and license). | Ghi nguồn cảnh quay lấy từ bên ngoài trong phần mô tả (nguồn và giấy phép). |
| `genre.name.factual` | factual | kiến thức |
| `genre.name.story` | story | kể chuyện |
| `genre.name.music` | music | âm nhạc |
| `genre.name.unknown` | not clear | chưa rõ |
| `policy.bonus` | Bonus across all areas | Điểm cộng cho mọi mục |
| `human.title` | Signs of real human work | Dấu hiệu có người thật làm |
| `human.sources` | {k} of {n} descriptions cite sources | {k} trong {n} phần mô tả có dẫn nguồn |
| `human.corrections` | {k} carry a public correction | {k} có đính chính công khai |
| `human.aboutYes` | the About page says who makes the channel | trang Giới thiệu nói rõ ai làm kênh |
| `human.aboutNo` | the About page is empty or very short | trang Giới thiệu trống hoặc rất ngắn |
| `human.genre` | Genre: {genre} ({reason}). | Thể loại: {genre} ({reason}). |
| `human.fixGeneral` | List the sources for each video in its description, and say on the About page who makes the channel and how. This is the easiest evidence to show in a monetization review. | Ghi nguồn của từng video trong phần mô tả, và nói rõ trên trang Giới thiệu ai làm kênh, làm như thế nào. Đây là bằng chứng dễ đưa ra nhất khi kênh được xét duyệt kiếm tiền. |
| `human.notExpected` | Sources are not expected for this genre, so this is not counted against the channel. | Thể loại này không cần dẫn nguồn, nên thiếu nguồn không bị coi là lỗi của kênh. |
| `human.passGenre` | Pass --genre factual if this channel explains real events, so that missing sources are pointed out. | Nếu kênh giải thích sự kiện có thật, hãy thêm --genre factual để công cụ chỉ ra những chỗ thiếu nguồn. |
| `human.fixFactual` | Add 2 to 3 source links under each video, or a Sources list in the description, starting with the videos listed. Say on the About page who makes the channel and how. | Thêm 2 đến 3 link nguồn dưới mỗi video, hoặc một danh sách Nguồn trong phần mô tả, bắt đầu từ các video được liệt kê. Nói rõ trên trang Giới thiệu ai làm kênh, làm như thế nào. |
| `human.noSources` | no sources in the description | không có nguồn trong phần mô tả |
| `human.citesSources` | cites sources | có dẫn nguồn |
| `policy.massProduction` | Generic or Repetitive Content; Spam policy (automated mass-production) | Nội dung chung chung hoặc lặp lại; Chính sách spam (sản xuất hàng loạt tự động) |
| `production.title` | Mass-production patterns | Dấu hiệu sản xuất hàng loạt |
| `production.needs` | Needs at least 5 dated videos; found {n}. | Cần ít nhất 5 video có ngày đăng; mới có {n}. |
| `production.burstDetail` | published {min} min after "{prev}" | đăng {min} phút sau "{prev}" |
| `production.bursts` | {k} of {n} uploads came less than {min} minutes after the previous one | {k} trong {n} lần đăng cách lần trước chưa tới {min} phút |
| `production.dayBursts` | {k} of {n} videos went up {per} or more within 24 hours | {k} trong {n} video được đăng dồn, từ {per} video trở lên trong vòng 24 giờ |
| `production.maxPerDay` | up to {n} uploads in one day | có ngày đăng tới {n} video |
| `production.boiler` | {pct}% of descriptions say nothing specific to their video | {pct}% phần mô tả không có gì nói riêng về video đó |
| `production.notesOnly` | Daily batches and boilerplate descriptions are notes only: they do not count toward a flag. | Đăng thành đợt trong ngày và mô tả theo mẫu chỉ là ghi chú: không tính vào việc gắn cờ. |
| `production.none` | Upload timing and descriptions do not look batch-produced. | Thời điểm đăng và phần mô tả không có vẻ làm hàng loạt. |
| `production.fix` | Space uploads out and publish only what has been reviewed. Write a description for each video that says what this video covers and where its facts come from. | Đăng giãn ra và chỉ đăng những video đã được xem lại. Viết cho mỗi video một phần mô tả nói rõ video nói về điều gì và thông tin lấy từ đâu. |
| `scripts.title` | Script repetition | Kịch bản lặp lại |
| `scripts.needs` | Needs transcripts or scripts for at least 2 videos; found {n}. Pass them with --transcripts. | Cần transcript hoặc kịch bản của ít nhất 2 video; mới có {n}. Thêm bằng --transcripts. |
| `scripts.needsShort` | Needs transcripts or scripts for at least 2 videos; found {n} ({short} more too short to compare, under {min} words). Pass them with --transcripts. | Cần transcript hoặc kịch bản của ít nhất 2 video; mới có {n} (còn {short} bản nữa quá ngắn, dưới {min} từ, không so được). Thêm bằng --transcripts. |
| `scripts.pairLabel` | "{a}" and "{b}" | "{a}" và "{b}" |
| `scripts.pairDetail` | {pct}% of masked 5-word sequences are shared | trùng {pct}% chuỗi 5 từ sau khi che tên riêng và con số |
| `scripts.pass` | {k} of {n} scripts closely match another one. On average a script shares {pct}% of its phrasing with its closest sibling once names and numbers are masked. | {k} trong {n} kịch bản rất giống một kịch bản khác. Sau khi che tên riêng và con số, trung bình mỗi kịch bản trùng {pct}% cách diễn đạt với kịch bản giống nó nhất. |
| `scripts.flagged` | {k} of {n} scripts read like another one with the subject swapped. On average a script shares {pct}% of its phrasing with its closest sibling once names and numbers are masked. | {k} trong {n} kịch bản đọc lên như một kịch bản khác chỉ thay chủ đề. Sau khi che tên riêng và con số, trung bình mỗi kịch bản trùng {pct}% cách diễn đạt với kịch bản giống nó nhất. |
| `scripts.fix` | Write each script from its own research instead of filling a fixed outline. Start with the pairs listed as evidence: change the structure and the argument, not just the nouns. | Viết mỗi kịch bản từ phần tìm hiểu riêng cho video đó, đừng điền vào một dàn ý cố định. Bắt đầu từ các cặp được liệt kê làm bằng chứng: đổi cả cấu trúc và lập luận, đừng chỉ đổi danh từ. |
| `stills.title` | Still frames | Hình tĩnh |
| `stills.needs` | Needs preview frames of at least 5 videos longer than a minute; read {n}. | Cần khung hình xem trước của ít nhất 5 video dài hơn một phút; mới đọc được {n}. |
| `stills.found` | {k} of {n} sampled videos are mostly still pictures, one after another | {k} trong {n} video trong mẫu phần lớn là hình tĩnh nối tiếp nhau |
| `stills.pace` | on average a new picture every {s} seconds | trung bình {s} giây mới đổi một hình |
| `stills.held` | {pct}% held pictures, {n} different ones | {pct}% là hình đứng yên, gồm {n} hình khác nhau |
| `stills.music` | This is not used for music channels, where artwork and visualisers are normal. | Không áp dụng cho kênh âm nhạc, vì ở đó ảnh bìa và hiệu ứng hình (visualiser) là chuyện bình thường. |
| `stills.calibrating` | Being calibrated: reported only, it does not change the result. | Đang hiệu chỉnh: chỉ nêu trong báo cáo, không làm thay đổi kết quả. |
| `stills.below` | {found}, below the threshold. | {found}, dưới ngưỡng. |
| `stills.fix` | Make the pictures move with the narration: footage, animation, or edits that show what is being said. A still picture under narration is allowed; a video that is mostly a series of held pictures reads as mass-produced. Start with the videos listed. | Cho hình chuyển động theo lời dẫn: cảnh quay, hoạt hình, hoặc cách dựng thể hiện đúng điều đang nói. Đặt một hình tĩnh dưới lời dẫn là được phép; còn một video phần lớn là chuỗi hình đứng yên thì trông như làm hàng loạt. Bắt đầu từ các video được liệt kê. |
| `thumbs.title` | Look-alike thumbnails | Thumbnail na ná nhau |
| `thumbs.needs` | Needs the thumbnails of at least 5 videos; read {n}. | Cần thumbnail của ít nhất 5 video; mới đọc được {n}. |
| `thumbs.none` | No thumbnail layout is shared by three or more recent videos. | Không có bố cục thumbnail nào lặp lại ở từ ba video gần đây trở lên. |
| `thumbs.below` | {k} of {n} recent thumbnails share one layout, below the threshold. | {k} trong {n} thumbnail gần đây dùng chung một bố cục, dưới ngưỡng. |
| `thumbs.corroborated` | {k} of {n} recent thumbnails share one layout, and the scripts behind them also repeat. | {k} trong {n} thumbnail gần đây dùng chung một bố cục, và kịch bản của các video đó cũng lặp lại. |
| `thumbs.scriptsDiffer` | {k} of {n} recent thumbnails share one layout, but the scripts behind them differ. A consistent thumbnail style is allowed. | {k} trong {n} thumbnail gần đây dùng chung một bố cục, nhưng kịch bản của các video đó khác nhau. Giữ một phong cách thumbnail thống nhất là được phép. |
| `thumbs.flagOnly` | {k} of {n} recent thumbnails share one layout. This is only a flag: supply transcripts to check whether the videos themselves repeat. | {k} trong {n} thumbnail gần đây dùng chung một bố cục. Đây chỉ là dấu hiệu: hãy thêm transcript để xem bản thân các video có lặp lại không. |
| `thumbs.fix` | Keep the brand (font, colours, logo) but build each thumbnail around a picture that belongs to that video, so that two of them cannot be told apart only by the text. Run the check again with transcripts to confirm the videos themselves differ. | Giữ nhận diện của kênh (phông chữ, màu, logo), nhưng dựng mỗi thumbnail quanh một hình ảnh của riêng video đó, để hai thumbnail không chỉ khác nhau ở dòng chữ. Chạy lại kiểm tra kèm transcript để xác nhận bản thân các video khác nhau. |
| `channel.captionsCap` | This was measured on captions read from YouTube, so it is shown as {low}, not {high}: pass your own scripts with --transcripts for a firm result. | Phần này đo trên phụ đề đọc từ YouTube, nên chỉ hiện là {low}, không phải {high}: hãy thêm kịch bản của chính bạn bằng --transcripts để có kết quả rõ ràng. |
| `channel.scriptsNotMeasured` | Script repetition was not measured: {n} usable transcript(s) were found and at least 2 are needed. | Chưa đo được kịch bản lặp lại: mới có {n} transcript dùng được, cần ít nhất 2. |
| `channel.scriptsTooShort` | {n} more were too short to compare (under {min} words). | Còn {n} bản nữa quá ngắn, không so được (dưới {min} từ). |
| `channel.scriptsTried` | {none} of the videos tried have no captions and {failed} could not be read. This is not a "{noFlags}" for scripts. | Trong các video đã thử, {none} video không có phụ đề và {failed} video không đọc được. Như vậy không có nghĩa là phần kịch bản "{noFlags}". |
| `channel.passTranscripts` | Pass transcripts with --transcripts to measure it. | Thêm transcript bằng --transcripts để đo phần này. |
| `channel.promises` | {k} of {n} recent titles make a strong promise, for example "{example}": check that each video shows evidence for it. | {k} trong {n} tiêu đề gần đây hứa rất mạnh, ví dụ "{example}": hãy xem từng video có đưa ra bằng chứng cho lời hứa đó không. |
| `channel.noteOnly` | On its own this is a note: it does not change the result. | Đứng một mình thì đây chỉ là ghi chú: không làm thay đổi kết quả. |
| `channel.limit.alignment` | This report shows how closely the channel lines up with YouTube's published monetization policies. It is not a prediction, and only YouTube decides monetization. | Báo cáo này cho biết kênh khớp đến đâu với các chính sách kiếm tiền mà YouTube đã công bố. Đây không phải dự đoán, và chỉ YouTube mới quyết định việc kiếm tiền. |
| `channel.limit.mostSerious` | The result is set by the most serious flag, not an average: one policy area is enough to lose monetization. A weak signal standing alone (titles, thumbnails, shared footage, still frames, viewer complaints) is shown as a note and does not set the result. | Kết quả tính theo dấu hiệu nặng nhất, không lấy trung bình: chỉ cần vướng một mục chính sách là đủ để mất kiếm tiền. Một dấu hiệu yếu đứng một mình (tiêu đề, thumbnail, cảnh quay dùng chung, hình tĩnh, người xem phàn nàn) chỉ hiện dưới dạng ghi chú và không quyết định kết quả. |
| `channel.limit.calibration` | Each rule says how far calibration backs it. On 59 popularity-matched pairs of demonetized and monetized channels (2026-12-07), only mass-production told them apart clearly; look-alike thumbnails pointed the right way; the other rules did not separate yet. | Mỗi quy tắc đều ghi rõ hiệu chỉnh ủng hộ nó đến đâu. Trên 59 cặp kênh có độ phổ biến tương đương, một bên bị tắt kiếm tiền và một bên đang kiếm tiền (2026-12-07), chỉ dấu hiệu sản xuất hàng loạt phân biệt rõ được hai nhóm; thumbnail na ná nhau đi đúng hướng; các quy tắc còn lại chưa phân biệt được. |
| `channel.limit.partial` | Partial check: part of the reads did not complete ({reasons}) The problems below were found in what was read; more may be in the rest. Run again later. | Kiểm tra một phần: một phần dữ liệu chưa đọc được ({reasons}) Các vấn đề dưới đây được tìm thấy trong phần đã đọc; phần còn lại có thể còn vấn đề khác. Hãy chạy lại sau. |
| `channel.limit.partialClean` | Partial check: part of the reads did not complete ({reasons}) No result is given on part of the data. Run again later. | Kiểm tra một phần: một phần dữ liệu chưa đọc được ({reasons}) Phần dữ liệu đó không có kết quả. Hãy chạy lại sau. |
| `channel.limit.notEnough` | Not enough data: {n} public video(s) were found and at least {min} are needed. No result is given. | Chưa đủ dữ liệu: tìm thấy {n} video công khai, cần ít nhất {min}. Không đưa ra kết quả. |
| `channel.limit.sample` | The sample is the {newest} newest videos plus the {viewed} most viewed older ones, because those are what YouTube says its reviewers may focus on. | Mẫu gồm {newest} video mới nhất và {viewed} video cũ nhiều lượt xem nhất, vì YouTube nói người xét duyệt của họ có thể tập trung vào những video đó. |
| `channel.limit.thresholds` | YouTube publishes no numeric thresholds for any of this. Every threshold here is Unslop's own and can be changed in the config. | YouTube không công bố ngưỡng bằng con số cho bất kỳ điều nào ở đây. Mọi ngưỡng trong báo cáo là của riêng Unslop và có thể đổi trong file cấu hình. |
| `channel.limit.rss` | Only the newest videos from the public feed were read (about 15), without durations or the About page. | Chỉ đọc các video mới nhất từ feed công khai (khoảng 15 video), không có thời lượng và không có trang Giới thiệu. |
| `channel.limit.publicPages` | No API key was used. {n} videos were listed from the channel's public pages; exact dates, frames and comments were read for the sampled videos only, and the About page was not read. | Không dùng API key. {n} video được lấy từ các trang công khai của kênh; ngày đăng chính xác, khung hình và bình luận chỉ được đọc ở các video trong mẫu, còn trang Giới thiệu thì không đọc. |
| `channel.limit.titlesFlagOnly` | Title templating can only be a flag. | Tiêu đề theo khuôn chỉ có thể dừng ở mức dấu hiệu. |
| `channel.limit.noTranscripts` | No transcripts were supplied, so script repetition was not measured and title templating can only be a flag. | Không có transcript, nên chưa đo được kịch bản lặp lại, và tiêu đề theo khuôn chỉ có thể dừng ở mức dấu hiệu. |
| `channel.limit.captions` | Script repetition compared {n} transcripts, {k} of them captions read from YouTube for videos spread over the channel's history. Captions can be automatic, with words misheard and names left uncapitalised, so swapped names are masked less well than in a script file, and a result built on them is {low} at most. | Phần kịch bản lặp lại so sánh {n} transcript, trong đó {k} bản là phụ đề đọc từ YouTube của các video rải khắp lịch sử kênh. Phụ đề có thể là phụ đề tự động, nghe nhầm từ và không viết hoa tên riêng, nên việc che những tên bị thay kém chính xác hơn so với file kịch bản, và kết quả dựa trên phụ đề cao nhất chỉ là {low}. |
| `channel.limit.noThumbnails` | Thumbnails were not compared: fewer than 5 could be read. They are read when a channel is fetched, so a snapshot saved by an older version has none. | Chưa so thumbnail: đọc được chưa tới 5 thumbnail. Thumbnail được đọc lúc tải dữ liệu kênh, nên snapshot lưu từ phiên bản cũ không có. |
| `channel.summary.notEnough` | Not enough data: {n} video(s) found, at least {min} needed. This is not a "{noFlags}" result. | Chưa đủ dữ liệu: tìm thấy {n} video, cần ít nhất {min}. Đây không phải là kết quả "{noFlags}". |
| `channel.summary.partial` | This channel could not be checked fully because part of the reads did not complete. Nothing was flagged in what was read, but that is not a "{noFlags}" result. Run again later. | Kênh này chưa kiểm tra được trọn vẹn vì một phần dữ liệu chưa đọc được. Phần đã đọc không có gì báo lỗi, nhưng đó không phải là kết quả "{noFlags}". Hãy chạy lại sau. |
| `channel.summary.noScripts` | Script repetition could not be measured: fewer than two transcripts were read. Nothing was flagged on the other rules, but without the scripts that is not a "{noFlags}" result. Supply transcripts (--transcripts) or run the CLI with the browser read to measure it. | Chưa đo được kịch bản lặp lại: đọc được ít hơn hai transcript. Các quy tắc còn lại không báo lỗi, nhưng thiếu kịch bản thì đó không phải là kết quả "{noFlags}". Hãy cung cấp transcript (--transcripts) hoặc chạy CLI có đọc qua trình duyệt để đo. |
| `channel.summary.noResult` | Not enough data for a result. See the limits below. | Chưa đủ dữ liệu để có kết quả. Xem phần Giới hạn bên dưới. |
| `channel.summary.pass` | None of the measured rules fired. That is not a guarantee of monetization: it only covers what was checked here. | Không quy tắc nào trong số đã đo báo lỗi. Đó không phải là lời hứa về kiếm tiền: kết quả này chỉ nói về những gì đã kiểm tra ở đây. |
| `channel.summary.oneNote` | One note to read: {title}. | Có một ghi chú nên đọc: {title}. |
| `channel.summary.worst` | Most serious: {title}. | Nặng nhất: {title}. |
| `report.nothingToFix` | Nothing needs fixing in what was measured. | Trong những gì đã đo, không có gì cần sửa. |
| `report.channelHeading` | Unslop channel check: {title} | Unslop kiểm tra kênh: {title} |
| `report.rulesFlagged` | {k} of {n} measured rules flagged | {k} trong {n} quy tắc đã đo báo lỗi |
| `report.counts` | {videos} videos, {transcripts} transcripts · data: {source} | {videos} video, {transcripts} transcript · dữ liệu: {source} |
| `report.partialLabel` | Partial check: | Kiểm tra một phần: |
| `report.partialText` | Part of the reads did not complete ({reasons}) Run again later for a full check. | Một phần dữ liệu chưa đọc được ({reasons}) Hãy chạy lại sau để kiểm tra đầy đủ. |
| `report.fixFirst` | Fix these first | Sửa những điều này trước |
| `report.everyRule` | Every rule, with what was found | Tất cả quy tắc và những gì tìm thấy |
| `report.col.rule` | Rule | Quy tắc |
| `report.col.result` | Result | Kết quả |
| `report.col.calibration` | Calibration | Hiệu chỉnh |
| `report.col.found` | What was found | Tìm thấy gì |
| `report.limits` | Limits | Giới hạn |
| `report.footer` | unslop-channel {version}. Not affiliated with YouTube. | unslop-channel {version}. Không liên kết với YouTube. |
| `html.notMeasuredPartial` | {notEnoughData}: part of the check could not be read | {notEnoughData}: một phần dữ liệu cần kiểm tra chưa đọc được |
| `html.notMeasuredScripts` | {notEnoughData}: no transcripts to compare | {notEnoughData}: không có transcript để so sánh |
| `html.notMeasuredFew` | {notEnoughData}: too few videos to judge | {notEnoughData}: quá ít video để đánh giá |
| `html.noFlagsOn` | {noFlags} on {n} measured rules | {noFlags} ở {n} quy tắc đã đo |
| `html.myChannel` | My channel | Kênh của tôi |
| `html.card.checked` | Checked {n} videos | Đã kiểm tra {n} video |
| `html.card.scripts` | , {n} scripts | , {n} kịch bản |
| `html.card.comments` | , {n} comments | , {n} bình luận |
| `html.post.comments` | , {n} viewer comments | , {n} bình luận của người xem |
| `html.card.fixing` | Fixing next: {list} | Sẽ sửa tiếp: {list} |
| `html.card.ofRules` | of {n} measured rules flagged | trong {n} quy tắc đã đo báo lỗi |
| `html.card.footer` | Checked with Unslop, open source · {date} · v{version} | Kiểm tra bằng Unslop, mã nguồn mở · {date} · v{version} |
| `html.card.notYouTube` | Not YouTube data. Not affiliated with YouTube. | Không phải dữ liệu của YouTube. Không liên kết với YouTube. |
| `html.post.footer` | Checked with Unslop, open source, run on my own computer. Not YouTube data, not affiliated with YouTube. github.com/udify-hq/unslop-channel | Kiểm tra bằng Unslop, mã nguồn mở, chạy trên máy của tôi. Không phải dữ liệu của YouTube, không liên kết với YouTube. github.com/udify-hq/unslop-channel |
| `html.read.listed` | videos listed | video được liệt kê |
| `html.read.checked` | checked closely | kiểm tra kỹ |
| `html.read.scripts` | scripts compared | kịch bản đã so |
| `html.read.comments` | viewer comments read | bình luận đã đọc |
| `html.read.key` | Key | Có API key |
| `html.read.noKey` | No key | Không có API key |
| `html.read.publicPages` | public pages only | chỉ trang công khai |
| `html.fixOne` | Fix these first | Sửa điều này trước |
| `html.fixN` | Fix these {n} first | Sửa {n} điều này trước |
| `html.fixLead` | In this order. Each one names the videos that triggered it. Tick them off as you go: the ticks stay in this browser. | Theo thứ tự này. Mỗi mục ghi rõ những video làm nó báo lỗi. Làm xong mục nào thì đánh dấu mục đó: dấu tích được lưu trong trình duyệt này. |
| `html.copyChecklist` | Copy checklist | Sao chép danh sách |
| `html.nothingFirst` | Nothing to fix first | Không có gì cần sửa trước |
| `html.tooLittle` | Too little to judge. | Quá ít dữ liệu để đánh giá. |
| `html.runAgain` | Run the check again before your next batch of uploads to see whether anything changed. | Trước đợt đăng video tiếp theo, hãy chạy lại kiểm tra để xem có gì thay đổi không. |
| `html.pageTitle` | Unslop check: {title} | Unslop kiểm tra: {title} |
| `html.checkedOn` | Checked {date} with unslop-channel {version} | Kiểm tra ngày {date} bằng unslop-channel {version} |
| `html.namesVideos` | Every finding below names the videos behind it. | Mỗi phát hiện bên dưới đều ghi rõ là ở những video nào. |
| `html.rulesHeading` | What was checked, and how far to trust each rule | Đã kiểm tra những gì, và mỗi quy tắc đáng tin đến đâu |
| `html.whatRead` | What was read | Đã đọc những gì |
| `html.share.heading` | Share your result | Chia sẻ kết quả |
| `html.share.lead` | You choose what goes on the card. Nothing leaves your computer until you post it yourself. | Bạn tự chọn những gì hiện trên thẻ. Không có gì rời khỏi máy bạn cho tới khi bạn tự đăng. |
| `html.share.preview` | Share card preview | Xem trước thẻ chia sẻ |
| `html.share.legend` | Show on the card | Hiện trên thẻ |
| `html.share.name` | Channel name | Tên kênh |
| `html.share.read` | What was checked | Đã kiểm tra những gì |
| `html.share.rules` | Each rule's result | Kết quả từng quy tắc |
| `html.share.fix` | What I'm fixing | Những gì tôi đang sửa |
| `html.share.save` | Save image | Lưu ảnh |
| `html.share.copy` | Copy post text | Sao chép nội dung bài đăng |
| `html.share.note` | The card always says it is not YouTube data and that Unslop is not affiliated with YouTube. | Thẻ luôn ghi rằng đây không phải dữ liệu của YouTube và Unslop không liên kết với YouTube. |
| `html.everyLead` | Measured by code. The same channel data always gives the same result. | Đo bằng code. Cùng một dữ liệu kênh thì luôn ra cùng một kết quả. |
| `html.limitsSummary` | How this was checked, and its limits | Cách kiểm tra và các giới hạn |
| `html.footer` | unslop-channel {version} · Not affiliated with YouTube · Made on this computer, nothing uploaded. | unslop-channel {version} · Không liên kết với YouTube · Tạo ngay trên máy này, không tải gì lên. |
| `html.js.copied` | Copied. | Đã sao chép. |
| `html.js.copyBlocked` | Copy was blocked. Select the text by hand. | Bị chặn sao chép. Bạn hãy tự bôi đen đoạn chữ để chép. |
| `html.js.copyUnavailable` | Copy is not available here. | Không sao chép được ở đây. |
| `html.js.saved` | Saved to your downloads. | Đã lưu vào thư mục Tải xuống. |
| `html.js.saveBlocked` | Saving was blocked here. Right-click the card to save it. | Ở đây bị chặn lưu. Bấm chuột phải vào thẻ để lưu. |
| `html.notGuarantee` | That is not a guarantee of monetization. | Đó không phải là lời hứa về kiếm tiền. |
| `html.openFull` | Open full report | Mở báo cáo đầy đủ |
| `html.saveCard` | Save share card | Lưu thẻ chia sẻ |
| `html.fragmentNote` | Runs on your computer. Not YouTube data. Not affiliated with YouTube. | Chạy trên máy của bạn. Không phải dữ liệu của YouTube. Không liên kết với YouTube. |

## Draft check and video gate (393)

| Key | English | Vietnamese |
|---|---|---|
| `note.voice` | If the voice is an AI clone of a real person, you need that person's permission, and YouTube's altered or synthetic content label must be on. | Nếu giọng đọc là giọng AI nhái một người thật, bạn cần người đó cho phép, và phải bật nhãn nội dung đã qua chỉnh sửa hoặc tổng hợp (altered or synthetic content) của YouTube. |
| `note.presenter` | If an AI avatar shows a real person's face, you need that person's permission and the label. | Nếu avatar AI mang khuôn mặt của một người thật, bạn cần người đó cho phép và phải bật nhãn. |
| `note.footage` | If you use outside footage, keep its license, and add your own narration, commentary or editing to it. | Nếu dùng cảnh quay lấy từ bên ngoài, hãy giữ giấy phép của nó, và thêm lời dẫn, bình luận hoặc cách dựng của riêng bạn. |
| `note.sources` | No sources were found in the script. Sources are not required. For videos about real events, science or history, they are the easiest evidence of your own research. | Không tìm thấy nguồn trong kịch bản. Nguồn không bắt buộc. Với video về sự kiện có thật, khoa học hay lịch sử, nguồn là bằng chứng dễ đưa ra nhất cho thấy bạn đã tự tìm hiểu. |
| `note.sourcesFigures` | The script has {n} figures or dates. | Kịch bản có {n} con số hoặc ngày tháng. |
| `note.disclosure` | If the video shows realistic people, places or events that did not happen, turn on the altered or synthetic content label. | Nếu video có người, địa điểm hoặc sự kiện trông như thật nhưng không có thật, hãy bật nhãn nội dung đã qua chỉnh sửa hoặc tổng hợp. |
| `draft.skip.idea` | No idea was given. Pass --idea with the video's question in one sentence to check it. | Chưa có ý tưởng. Thêm --idea kèm câu hỏi của video, viết gọn trong một câu, để kiểm tra. |
| `draft.skip.competitors` | No competing videos were given. Pass --vs <link> for each of the 1-3 closest videos. | Chưa có video cạnh tranh. Thêm --vs <link> cho từng video trong 1-3 video gần giống video của bạn nhất. |
| `draft.skip.advantage` | No advantage over the competing videos was given (pitch.yaml or draft.yaml). | Chưa nêu điểm hơn so với các video cạnh tranh (pitch.yaml hoặc draft.yaml). |
| `draft.skip.swap` | The swap test was not answered (pitch.yaml or draft.yaml). | Chưa trả lời phép thử đổi kênh (pitch.yaml hoặc draft.yaml). |
| `draft.skip.noText` | The script has no text to check. | Kịch bản không có chữ để kiểm tra. |
| `draft.skip.noSources` | No source table and no links in the script. Sources are not required; see the note. | Không có bảng nguồn, trong kịch bản cũng không có link. Nguồn không bắt buộc; xem ghi chú. |
| `draft.linksAsSources` | {n} link(s) found in the script; they are used as the source list. | Tìm thấy {n} link trong kịch bản; các link này được dùng làm danh sách nguồn. |
| `draft.skip.linksVerified` | The sources come from links in the script, so whether each was read in full is not known. | Nguồn lấy từ các link trong kịch bản, nên không biết từng nguồn đã được đọc hết hay chưa. |
| `draft.skip.linksVerbatim` | The sources come from links in the script, with no quotes to compare against. | Nguồn lấy từ các link trong kịch bản, không có câu trích để so. |
| `draft.skip.linksFigures` | The sources come from links in the script, so figures are not matched against a source table. | Nguồn lấy từ các link trong kịch bản, nên con số không được đối chiếu với bảng nguồn. |
| `draft.linkSites` | The links come from {n} site(s). | Các link thuộc {n} trang web. |
| `draft.skip.footage` | The footage and its length were not listed, so reuse and rights were not measured. | Chưa liệt kê cảnh quay và độ dài, nên chưa đo việc dùng lại và quyền sử dụng. |
| `draft.skip.likeness` | Whether a real person's likeness appears was not stated. | Chưa nói video có hình ảnh của người thật hay không. |
| `draft.skip.disclosure` | Whether the video shows realistic synthetic content was not stated; see the note. | Chưa nói video có nội dung tổng hợp trông như thật hay không; xem ghi chú. |
| `draft.skip.avatar` | Whose face the AI avatar shows was not stated; see the note. | Chưa nói avatar AI mang khuôn mặt của ai; xem ghi chú. |
| `draft.skip.voice` | Whether the voice is directed for this channel was not stated. | Chưa nói giọng đọc có được tinh chỉnh riêng cho kênh này hay không. |
| `draft.skip.look` | Whether the cut follows the channel's style guide was not stated. | Chưa nói bản dựng có theo bộ quy chuẩn hình ảnh của kênh hay không. |
| `draft.channelLengths` | The channel's last {n} videos run {min} to {max}. | {n} video mới nhất của kênh dài từ {min} đến {max}. |
| `content.outline.title` | Not the channel's outline with the subject swapped | Không phải dàn ý cũ của kênh chỉ thay chủ đề |
| `draft.outline.noEarlier` | No earlier scripts or channel transcripts were found to compare with. | Không tìm thấy kịch bản cũ hay transcript của kênh để so. |
| `draft.outline.noChannel` | No channel to compare with. Pass --channel @handle, set channel.handle in unslop.config.yaml, or pass --previous with earlier scripts. | Không có kênh để so. Thêm --channel @handle, đặt channel.handle trong unslop.config.yaml, hoặc thêm --previous kèm các kịch bản cũ. |
| `draft.reason.pitch` | no idea or competing videos given (--idea, --vs or pitch.yaml) | chưa có ý tưởng hay video cạnh tranh (--idea, --vs hoặc pitch.yaml) |
| `draft.reason.noCaptions` | the video has no captions that could be read | video không có phụ đề đọc được |
| `draft.reason.noScript` | no script file found (.md, .txt, .docx, .srt or .vtt) | không tìm thấy file kịch bản (.md, .txt, .docx, .srt hoặc .vtt) |
| `draft.reason.cut` | no video yet; nothing about the voice, presenter or footage was stated | chưa có video; chưa nói gì về giọng đọc, người dẫn hay cảnh quay |
| `draft.reason.allNeedInput` | every check at this stage needs input that was not given | mọi mục kiểm tra ở bước này đều cần thông tin chưa được đưa vào |
| `note.thumbnail` | The thumbnail's text and meaning are not measured: code does not read pictures. A reviewer should check that it promises only what the video shows. | Chữ và ý nghĩa của thumbnail không được đo: code không đọc được hình. Người duyệt nên xem thumbnail có chỉ hứa những gì video thật sự có không. |
| `draft.limit.noFlags` | "{noFlags}" means none of the rules checked here fired. It is not a guarantee about monetization; only YouTube decides that. | "{noFlags}" nghĩa là không quy tắc nào được kiểm tra ở đây báo lỗi. Đó không phải là lời hứa về kiếm tiền; chỉ YouTube quyết định việc đó. |
| `draft.limit.notes` | Notes are what the tool could not determine. They never change the result. | Ghi chú là những điều công cụ không xác định được. Ghi chú không bao giờ làm thay đổi kết quả. |
| `draft.limit.pending` | {n} judgment item(s) need a second pair of eyes: someone who did not make this draft. | {n} câu hỏi đánh giá cần thêm một người khác xem lại: người không tham gia làm bản nháp này. |
| `draft.limit.channel` | The draft was compared with the published videos of {name}. | Bản nháp được so với các video đã đăng của {name}. |
| `draft.limit.link` | The linked video was read from its public page on this machine. Only a hash of its thumbnail is kept, never the picture. | Video trong link được đọc từ trang công khai của nó, ngay trên máy này. Chỉ giữ lại mã băm của thumbnail, không bao giờ giữ hình. |
| `judgment.pitch-advantage-concrete.title` | Is the advantage concrete? | Điểm hơn có cụ thể không? |
| `judgment.pitch-advantage-concrete.question` | Open the competitor links. Is the named advantage (new angle, stronger content, better craft, or newer information) real and specific, or just a claim that this one will be better? | Mở các link video cạnh tranh. Điểm hơn đã nêu (góc nhìn mới, nội dung mạnh hơn, làm kỹ hơn, hoặc thông tin mới hơn) có thật và cụ thể không, hay chỉ là nói suông rằng video này sẽ hay hơn? |
| `judgment.pitch-swap-test.title` | Swap test | Phép thử đổi kênh |
| `judgment.pitch-swap-test.question` | If this video were posted on another channel in the same niche, would anyone notice? If not, it fails. | Nếu video này được đăng trên một kênh khác cùng mảng, có ai nhận ra không? Nếu không thì video không qua phép thử. |
| `judgment.pitch-no-deception.title` | Not a fabricated event, and not someone else's work retold | Không bịa sự kiện, không kể lại tác phẩm của người khác |
| `judgment.pitch-no-deception.question` | Does the idea stage a fake real-world event as if it happened (a celebrity death, a disaster)? Does it rest mainly on someone else's story, film or clips without commentary or a storyline of your own? | Ý tưởng có dựng một sự kiện giả như thể đã xảy ra ngoài đời (một người nổi tiếng qua đời, một thảm họa) không? Có dựa chủ yếu vào câu chuyện, bộ phim hoặc clip của người khác mà thiếu bình luận hay mạch kể của riêng bạn không? |
| `judgment.script-facts-match-sources.title` | Do the facts match the sources? | Thông tin có khớp với nguồn không? |
| `judgment.script-facts-match-sources.question` | For every number, year, name and conclusion in the script: is it in the source table, and does the script claim more than the source does? Open the sources you can. Mark the rest "could not open" instead of assuming they are right. | Với từng con số, năm, tên riêng và kết luận trong kịch bản: nó có trong bảng nguồn không, và kịch bản có nói quá so với nguồn không? Nguồn nào mở được thì mở ra xem. Những nguồn còn lại, hãy ghi "không mở được", đừng mặc định là đúng. |
| `judgment.script-promise-payoff.title` | Does the video deliver what it promises? | Video có làm đúng điều đã hứa không? |
| `judgment.script-promise-payoff.question` | Is the main question stated in the opening, and does the ending answer that same question? | Câu hỏi chính có được nêu ở phần mở đầu không, và phần kết có trả lời đúng câu hỏi đó không? |
| `judgment.script-rewritten.title` | Is the research rewritten? | Phần tìm hiểu đã được viết lại chưa? |
| `judgment.script-rewritten.question` | Is the script built from the sources in the writer's own structure and words, rather than a source read back with light edits? | Kịch bản có được xây từ các nguồn theo cấu trúc và lời văn của chính người viết không, hay chỉ là đọc lại một nguồn rồi sửa qua loa? |
| `judgment.script-packaging-delivers.title` | Does the video deliver what the title and thumbnail promise? | Video có làm đúng điều tiêu đề và thumbnail hứa không? |
| `judgment.script-packaging-delivers.question` | Is every person, event and promise in the planned title and thumbnail actually in the script? | Mọi nhân vật, sự kiện và lời hứa trong tiêu đề và thumbnail dự kiến có thật sự nằm trong kịch bản không? |
| `judgment.cut-picture-matches-narration.title` | Does the picture say what the narration says? | Hình có khớp với lời dẫn không? |
| `judgment.cut-picture-matches-narration.question` | Sample at least one frame per second. Do on-screen numbers, labels and charts appear in the source table, and does each image show what the narration is saying at that moment? | Xem mẫu ít nhất một khung hình mỗi giây. Con số, nhãn và biểu đồ trên màn hình có trong bảng nguồn không, và mỗi hình có thể hiện đúng điều lời dẫn đang nói lúc đó không? |
| `judgment.cut-no-real-likeness.title` | No generated likeness of a real person | Không có hình ảnh người thật do AI tạo ra |
| `judgment.cut-no-real-likeness.question` | Look at the frames again: did a generated face or voice of a real person slip in? | Xem lại các khung hình: có khuôn mặt hay giọng nói của một người thật do AI tạo ra lọt vào không? |
| `judgment.cut-own-voice-and-look.title` | Does it look and sound like this channel? | Video có đúng chất hình và chất giọng của kênh này không? |
| `judgment.cut-own-voice-and-look.question` | Does the narration use the channel's own directed voice and the visuals its own style, or default stock choices any channel could have? | Lời dẫn có dùng giọng riêng đã được tinh chỉnh cho kênh, và hình ảnh có theo phong cách riêng của kênh không? Hay đó chỉ là những lựa chọn mặc định, có sẵn, kênh nào cũng dùng được? |
| `gate.limit.noFlags` | "{noFlags}" means none of the rules checked here fired. It is not a guarantee about monetization; only YouTube decides that. | "{noFlags}" nghĩa là không quy tắc nào được kiểm tra ở đây báo lỗi. Đó không phải là lời hứa về kiếm tiền; chỉ YouTube quyết định việc đó. |
| `gate.limit.pending` | {n} judgment item(s) still need a reviewer who did not make this draft. | Còn {n} câu hỏi đánh giá cần một người duyệt không tham gia làm bản nháp này. |
| `pitch.idea.title` | One clear idea | Một ý tưởng rõ ràng |
| `pitch.idea.none` | The pitch has no idea statement. | Phần đề xuất chưa có câu nêu ý tưởng. |
| `pitch.idea.noneFix` | State the video's question or point of view in one sentence. | Nêu câu hỏi hoặc góc nhìn của video trong một câu. |
| `pitch.idea.ok` | The idea fits in one sentence. | Ý tưởng gói gọn trong một câu. |
| `pitch.idea.long` | The idea runs to {n} sentence(s) and {w} words. It should fit in one sentence of 40 words or fewer. | Ý tưởng dài tới {n} câu, {w} từ. Nên gói gọn trong một câu, không quá 40 từ. |
| `pitch.idea.fix` | Cut the idea down to one question or one claim. | Rút ý tưởng lại còn một câu hỏi hoặc một luận điểm. |
| `pitch.recap.title` | Not a plain recap | Không chỉ là tóm tắt lại |
| `pitch.recap.hit` | "{text}" reads as a list or recap. That format is allowed when each video has its own focus, and it is also the easiest one to make interchangeable. | "{text}" đọc lên giống một danh sách hoặc bản tóm tắt. Dạng này được phép khi mỗi video có trọng tâm riêng, nhưng cũng là dạng dễ khiến các video na ná nhau nhất. |
| `pitch.recap.ok` | The pitch is not framed as a list or recap. | Đề xuất không phải dạng danh sách hay tóm tắt. |
| `pitch.recap.fix` | Pick the one question inside this topic that the video will answer, and pitch that. If the list is the point, say what yours argues that the others do not. | Chọn một câu hỏi trong chủ đề này mà video sẽ trả lời, rồi đề xuất theo câu hỏi đó. Nếu danh sách chính là điểm cốt lõi, hãy nói danh sách của bạn đưa ra lập luận gì mà các video khác không có. |
| `pitch.competitors.title` | Closest existing videos are listed | Đã liệt kê các video hiện có gần giống nhất |
| `pitch.competitors.ok` | {n} competitor link(s) listed. | Đã liệt kê {n} link video cạnh tranh. |
| `pitch.competitors.none` | No competitor links. Without them nobody can tell whether this video adds anything. | Chưa có link video cạnh tranh. Thiếu chúng thì không ai biết được video này có thêm gì mới không. |
| `pitch.competitors.fix` | Search with 3-5 keyword variants, look at the top results from the last two years, and list links to the 1-3 closest videos. | Tìm bằng 3-5 biến thể từ khóa, xem các kết quả đứng đầu trong hai năm gần đây, rồi liệt kê link của 1-3 video gần giống nhất. |
| `pitch.advantage.title` | A concrete advantage is named | Đã nêu một điểm hơn cụ thể |
| `pitch.advantage.ok` | Advantage named: {type}. | Điểm hơn đã nêu: {type}. |
| `pitch.advantage.none` | No advantage over the competing videos is named. | Chưa nêu điểm hơn so với các video cạnh tranh. |
| `pitch.advantage.badType` | Advantage type must be one of: {types}. | Loại điểm hơn phải là một trong: {types}. |
| `pitch.advantage.noneFix` | Name one concrete way this video beats the closest ones: a new angle, stronger content, clearly better craft, or newer information. If you cannot, drop the topic or change the angle. | Nêu cụ thể một điểm mà video này hơn các video gần giống nhất: góc nhìn mới, nội dung mạnh hơn, làm kỹ hơn hẳn, hoặc thông tin mới hơn. Nếu không nêu được, hãy bỏ chủ đề này hoặc đổi góc nhìn. |
| `pitch.advantage.vague` | The advantage statement is vague: "{text}". | Điểm hơn còn mơ hồ: "{text}". |
| `pitch.advantage.vagueFix` | Say exactly what is new: which question the others did not ask, which source they missed, or what changed since they published. | Nói rõ cái mới là gì: câu hỏi nào các video kia chưa đặt ra, nguồn nào họ bỏ sót, hay điều gì đã thay đổi từ lúc họ đăng. |
| `pitch.swap.title` | Swap test is answered | Đã trả lời phép thử đổi kênh |
| `pitch.swap.ok` | The pitch says why this video belongs to this channel. | Đề xuất nói rõ vì sao video này thuộc về kênh này. |
| `pitch.swap.none` | The swap test is not answered. | Chưa trả lời phép thử đổi kênh. |
| `pitch.swap.fix` | Write one line on what would make a viewer notice if this exact video appeared on another channel in the niche. | Viết một dòng: nếu đúng video này xuất hiện trên một kênh khác cùng mảng, điều gì sẽ khiến người xem nhận ra? |
| `script.narration.title` | Script has narration | Kịch bản có lời dẫn |
| `script.narration.none` | No narration text was found in the script. | Không tìm thấy lời dẫn trong kịch bản. |
| `script.narration.fix` | Put the spoken text under "## Section" headings, optionally after a "**{label}:**" label. | Đặt lời đọc dưới các tiêu đề "## Phần", có thể sau nhãn "**{label}:**". |
| `script.sources.title` | Source table | Bảng nguồn |
| `script.sources.none` | No source table (sources.csv or sources.json) was found next to the script. | Không tìm thấy bảng nguồn (sources.csv hoặc sources.json) cạnh kịch bản. |
| `script.sources.count` | {n} sourced fact(s), {linked} with a link. | {n} thông tin có nguồn, trong đó {linked} có link. |
| `script.sources.countFew` | {n} sourced fact(s), {linked} with a link; at least {min} are expected. | {n} thông tin có nguồn, trong đó {linked} có link; cần ít nhất {min}. |
| `script.sources.fewFix` | Keep one row per fact: the claim, the source, a link, whether you read the full text, and the original wording. | Mỗi thông tin ghi một dòng: nhận định, nguồn, link, bạn đã đọc toàn văn chưa, và câu chữ gốc. |
| `script.sources.linkFix` | Add a link for every row, so a reviewer can open it. | Thêm link cho mọi dòng, để người duyệt mở ra xem được. |
| `script.sources.noSource` | (no source) | (không có nguồn) |
| `script.sources.noLink` | no link | không có link |
| `script.depth.title` | Research goes beyond the obvious page | Tìm hiểu sâu hơn trang ai cũng thấy |
| `script.depth.encyclopedia` | Every source is a general encyclopedia page. | Mọi nguồn đều là trang bách khoa toàn thư phổ thông. |
| `script.depth.oneSite` | Every source comes from one site ({site}). | Mọi nguồn đều lấy từ một trang web ({site}). |
| `script.depth.ok` | Sources come from {n} different sites. | Nguồn đến từ {n} trang web khác nhau. |
| `script.depth.fix` | Follow the references to the primary material: papers, datasets, archives, interviews, official records. | Lần theo phần trích dẫn tới tư liệu gốc: bài nghiên cứu, bộ dữ liệu, kho lưu trữ, bài phỏng vấn, văn bản chính thức. |
| `script.verified.title` | Sources were read in full | Nguồn đã được đọc toàn văn |
| `script.verified.message` | {full} of {n} sources are marked as checked against the full text. | {full} trong {n} nguồn được ghi là đã đối chiếu với toàn văn. |
| `script.verified.fix` | Read the full text of the sources the main claims rest on, and mark each row full-text or summary-only. | Đọc toàn văn những nguồn mà các nhận định chính dựa vào, và ghi mỗi dòng là full-text hoặc summary-only. |
| `script.figures.title` | Figures in the script appear in the source table | Con số trong kịch bản có trong bảng nguồn |
| `script.figures.hit` | {n} figure(s) in the narration are not in any source row: {list}. | {n} con số trong lời dẫn không có ở dòng nguồn nào: {list}. |
| `script.figures.ok` | Every figure in the narration appears in the source table. | Mọi con số trong lời dẫn đều có trong bảng nguồn. |
| `script.figures.fix` | Add a source row for each figure, or take the figure out. | Thêm một dòng nguồn cho mỗi con số, hoặc bỏ con số đó. |
| `script.verbatim.title` | Sources are rewritten, not read out | Nguồn được viết lại, không đọc nguyên văn |
| `script.verbatim.ok` | No run of {n}+ words is copied from a source quote. | Không có đoạn nào từ {n} từ trở lên chép từ câu trích của nguồn. |
| `script.verbatim.hit` | {pct}% of the narration is copied word for word from source quotes. | {pct}% lời dẫn chép nguyên văn từ câu trích của nguồn. |
| `script.verbatim.fix` | Rewrite the copied passages in the channel's own words and structure. Keep a short quotation only when it is attributed on screen or in the narration. | Viết lại các đoạn chép bằng lời văn và cấu trúc riêng của kênh. Chỉ giữ một câu trích ngắn khi có ghi rõ nguồn trên màn hình hoặc trong lời dẫn. |
| `script.verbatim.detail` | copied passage | đoạn chép |
| `script.expert.title` | No invented expert | Không bịa ra chuyên gia |
| `script.expert.hit` | The narration speaks as a professional ("{text}"). | Lời dẫn nói như thể mình là chuyên gia ("{text}"). |
| `script.expert.hitTopic` | The narration speaks as a professional ("{text}") on a {topics} topic. | Lời dẫn nói như thể mình là chuyên gia ("{text}") về chủ đề {topics}. |
| `script.expert.ok` | The narration does not pose as a doctor, lawyer or financial adviser. | Lời dẫn không đóng vai bác sĩ, luật sư hay cố vấn tài chính. |
| `script.expert.fix` | Remove the expert persona. Quote and cite real professionals instead. If a real credentialed person presents, set channel.hostIsCredentialedHuman in the config. | Bỏ vai chuyên gia. Thay vào đó, hãy trích lời và dẫn nguồn từ chuyên gia thật. Nếu người dẫn là người thật có bằng cấp chuyên môn, đặt channel.hostIsCredentialedHuman trong cấu hình. |
| `script.repetition.self` | this script | kịch bản này |
| `script.repetition.title` | Not a previous script with the subject swapped | Không phải kịch bản cũ chỉ thay chủ đề |
| `script.repetition.hit` | This script shares {pct}% of its phrasing with "{other}" once names and numbers are masked. | Sau khi che tên riêng và con số, kịch bản này trùng {pct}% cách diễn đạt với "{other}". |
| `script.repetition.ok` | Closest earlier script shares {pct}% of its phrasing. | Kịch bản cũ giống nhất trùng {pct}% cách diễn đạt. |
| `script.repetition.fix` | Change the structure and the argument, not just the nouns. | Đổi cả cấu trúc và lập luận, đừng chỉ đổi danh từ. |
| `script.repetition.detail` | {pct}% shared | trùng {pct}% |
| `script.stock.title` | Stock phrases | Cụm từ sáo mòn |
| `script.stock.hit` | Stock phrases found: {list}. | Có cụm từ sáo mòn: {list}. |
| `script.stock.ok` | None of the listed stock phrases appear. | Không thấy cụm nào trong danh sách cụm từ sáo mòn. |
| `script.stock.fix` | Replace each with the specific thing you mean. These phrases make scripts interchangeable. | Thay mỗi cụm bằng đúng điều cụ thể bạn muốn nói. Những cụm này khiến kịch bản nào cũng giống kịch bản nào. |
| `script.length.range` | {n} words is outside the channel's range of {lo}-{hi} | {n} từ, nằm ngoài khoảng {lo}-{hi} của kênh |
| `script.length.sentence` | longest sentence is {n} words (limit {limit}): "{text}..." | câu dài nhất có {n} từ (giới hạn {limit}): "{text}..." |
| `script.length.section` | section "{name}" runs about {sec} s (limit {limit}) | phần "{name}" dài khoảng {sec} giây (giới hạn {limit}) |
| `script.length.title` | Length and pacing | Độ dài và nhịp |
| `script.length.ok` | {n} words, about {min} minutes at {wpm} words per minute, in {sections} section(s). | {n} từ, khoảng {min} phút nếu đọc {wpm} từ mỗi phút, chia thành {sections} phần. |
| `cut.reuse.title` | Share of reused footage | Tỷ lệ cảnh quay dùng lại |
| `cut.reuse.none` | The manifest lists no segments, so reuse could not be measured. | Bảng kê không liệt kê đoạn nào, nên không đo được việc dùng lại. |
| `cut.reuse.noneFix` | List each segment with its source (original, ai-generated, stock, third-party) and length in seconds. | Liệt kê từng đoạn kèm nguồn (original, ai-generated, stock, third-party) và độ dài tính bằng giây. |
| `cut.reuse.fix` | Put your own narration or commentary over the footage, edit it substantively, or replace it with original material, then mark those segments transformed: true. A license does not change this: the reused content policy applies even when you have permission. | Thêm lời dẫn hoặc bình luận của chính bạn lên cảnh quay, dựng lại đáng kể, hoặc thay bằng tư liệu tự làm, rồi ghi transformed: true cho các đoạn đó. Có giấy phép cũng không thay đổi điều này: chính sách nội dung dùng lại vẫn áp dụng kể cả khi bạn đã được cho phép. |
| `cut.rights.title` | Rights to outside material | Quyền dùng tư liệu lấy từ bên ngoài |
| `cut.rights.ok` | Every outside segment has a license recorded. | Mọi đoạn lấy từ bên ngoài đều có ghi giấy phép. |
| `cut.rights.fix` | Record the license or permission for each segment, or remove it. | Ghi lại giấy phép hoặc sự cho phép cho từng đoạn, hoặc bỏ đoạn đó. |
| `cut.likeness.title` | No generated likeness of a real person | Không có hình ảnh người thật do AI tạo ra |
| `cut.likeness.generated` | The cut contains a generated likeness of a real person. | Bản dựng có hình ảnh một người thật do AI tạo ra. |
| `cut.likeness.unknown` | The manifest does not say whether a real person's likeness appears. | Bảng kê không nói video có hình ảnh người thật hay không. |
| `cut.likeness.fix` | Use rights-checked archival material, or hide or turn away the face. | Dùng tư liệu lưu trữ đã kiểm tra quyền sử dụng, hoặc che mặt hay để nhân vật quay mặt đi. |
| `cut.likeness.unknownFix` | Set realPersonLikeness to "none", "licensed-archival" or "generated". | Đặt realPersonLikeness là "none", "licensed-archival" hoặc "generated". |
| `cut.disclosure.none` | No realistic synthetic content declared. | Không có nội dung tổng hợp trông như thật nào được khai báo. |
| `cut.disclosure.unknown` | The manifest does not say whether the video has realistic synthetic content. | Bảng kê không nói video có nội dung tổng hợp trông như thật hay không. |
| `cut.disclosure.unknownFix` | Set realisticSyntheticContent to true or false. Clearly stylized animation is false. | Đặt realisticSyntheticContent là true hoặc false. Hoạt hình cách điệu rõ ràng là false. |
| `cut.disclosure.off` | The video has realistic synthetic content, and the altered-content disclosure is not turned on. | Video có nội dung tổng hợp trông như thật mà chưa bật nhãn nội dung đã qua chỉnh sửa. |
| `cut.disclosure.fix` | Turn on the altered or synthetic content disclosure when you upload. | Bật nhãn nội dung đã qua chỉnh sửa hoặc tổng hợp khi đăng video. |
| `cut.disclosure.ok` | Realistic synthetic content is disclosed. | Nội dung tổng hợp trông như thật đã được khai báo. |
| `cut.disclosure.title` | Synthetic content disclosure | Khai báo nội dung tổng hợp |
| `cut.avatar.invented` | The presenter is an AI avatar with an invented face. | Người dẫn là avatar AI với khuôn mặt hư cấu. |
| `cut.avatar.unknown` | The presenter is an AI avatar, and the manifest does not say whose face it is. | Người dẫn là avatar AI, và bảng kê không nói đó là khuôn mặt của ai. |
| `cut.avatar.unknownFix` | Set presenter.likenessOf to "none" (invented face), "self" (your own digital twin) or "real-person". | Đặt presenter.likenessOf là "none" (khuôn mặt hư cấu), "self" (bản sao số của chính bạn) hoặc "real-person". |
| `cut.avatar.noPermission` | The AI avatar uses a real person's likeness and no permission is recorded. | Avatar AI dùng hình ảnh của một người thật mà không ghi lại sự cho phép nào. |
| `cut.avatar.noPermissionFix` | Use an invented face or your own, or record the person's written permission in presenter.permission. | Dùng khuôn mặt hư cấu hoặc mặt của chính bạn, hoặc ghi văn bản cho phép của người đó vào presenter.permission. |
| `cut.avatar.notDisclosed` | The AI avatar makes a real person appear to say things they did not say, and the altered-content disclosure is not turned on. | Avatar AI khiến một người thật trông như đang nói những điều họ không hề nói, mà nhãn nội dung đã qua chỉnh sửa chưa được bật. |
| `cut.avatar.twinOff` | The presenter is your own digital twin and the altered-content disclosure is off. YouTube exempts cloning your own voice, but does not list a video twin as exempt. | Người dẫn là bản sao số của chính bạn và nhãn nội dung đã qua chỉnh sửa đang tắt. YouTube miễn khai báo khi bạn nhái giọng của chính mình, nhưng không ghi bản sao bằng video là được miễn. |
| `cut.avatar.twinOffFix` | Turn on the altered or synthetic content disclosure, or confirm on the disclosure help page that your case does not need it. | Bật nhãn nội dung đã qua chỉnh sửa hoặc tổng hợp, hoặc xem trang trợ giúp về khai báo để xác nhận trường hợp của bạn không cần bật. |
| `cut.avatar.twinOk` | The presenter is your own digital twin, and disclosure is turned on. | Người dẫn là bản sao số của chính bạn, và nhãn đã được bật. |
| `cut.avatar.title` | AI avatar presenter | Người dẫn là avatar AI |
| `cut.clone.title` | No cloned voice of a real person without permission | Không nhái giọng người thật khi chưa được cho phép |
| `cut.clone.none` | The narration clones a real person's voice and no permission is recorded. | Lời dẫn nhái giọng một người thật mà không ghi lại sự cho phép nào. |
| `cut.clone.fix` | Use your own voice, a licensed voice, or a designed voice that imitates nobody. Record written permission if the person agreed. | Dùng giọng của chính bạn, giọng có giấy phép, hoặc giọng tự thiết kế không bắt chước ai. Nếu người đó đồng ý, hãy ghi lại văn bản cho phép. |
| `cut.voice.title` | The channel's own voice | Giọng riêng của kênh |
| `cut.voice.stock` | The narration uses a default stock AI voice. | Lời dẫn dùng giọng AI mặc định có sẵn. |
| `cut.voice.unknown` | The manifest does not say which voice is used. | Bảng kê không nói dùng giọng nào. |
| `cut.voice.fix` | Use a human narrator or a voice directed for this channel (chosen, tuned and used consistently), not an out-of-the-box default. | Dùng người đọc thật hoặc một giọng được tinh chỉnh riêng cho kênh này (có chọn lọc, có chỉnh và dùng nhất quán), đừng dùng giọng mặc định có sẵn. |
| `cut.look.title` | The channel's own look | Hình ảnh riêng của kênh |
| `cut.look.ok` | The cut follows the channel's style guide. | Bản dựng theo bộ quy chuẩn hình ảnh của kênh. |
| `cut.look.no` | The cut does not follow the channel's style guide. | Bản dựng không theo bộ quy chuẩn hình ảnh của kênh. |
| `cut.look.unknown` | The manifest does not say whether the cut follows the channel's style guide. | Bảng kê không nói bản dựng có theo bộ quy chuẩn hình ảnh của kênh hay không. |
| `cut.look.fix` | Check palette, style and thumbnail language against the channel's style guide before the full render. | Trước khi xuất bản dựng hoàn chỉnh, hãy đối chiếu bảng màu, phong cách và cách làm thumbnail với bộ quy chuẩn hình ảnh của kênh. |
| `cut.approvals.title` | Recorded human sign-offs | Có ghi lại người duyệt |
| `cut.approvals.none` | No sign-offs recorded. A dated approval at each stage is the simplest proof that a person is accountable for the video. | Chưa ghi lại lần duyệt nào. Một lần duyệt có ghi ngày ở mỗi bước là bằng chứng đơn giản nhất cho thấy có người chịu trách nhiệm về video. |
| `cut.reuse.message` | {pct}% of the running time is stock or third-party footage with no narration, commentary or substantive editing of your own ({outside}% is outside footage in total). | {pct}% thời lượng là cảnh quay stock hoặc của bên thứ ba, không có lời dẫn, bình luận hay cách dựng đáng kể của riêng bạn (tính chung, {outside}% là cảnh quay lấy từ bên ngoài). |
| `cut.rights.thirdParty` | {n} third-party segment(s) have no license or permission recorded. | {n} đoạn của bên thứ ba không ghi giấy phép hay sự cho phép. |
| `cut.rights.stock` | {n} stock segment(s) have no license recorded. | {n} đoạn stock không ghi giấy phép. |
| `cut.likeness.stated` | Real-person likeness: {value}. | Hình ảnh người thật: {value}. |
| `cut.avatar.permitted` | The AI avatar uses a real person's likeness, with permission recorded ({permission}) and disclosure turned on. | Avatar AI dùng hình ảnh của một người thật, có ghi lại sự cho phép ({permission}) và đã bật nhãn. |
| `cut.clone.ok` | The narration clones a real person's voice, with permission recorded: {permission}. | Lời dẫn nhái giọng một người thật, có ghi lại sự cho phép: {permission}. |
| `cut.voice.named` | Voice: {voice} ({name}). | Giọng: {voice} ({name}). |
| `cut.voice.stated` | Voice: {voice}. | Giọng: {voice}. |
| `cut.approvals.ok` | {n} sign-off(s) recorded: {list}. | Đã ghi lại {n} lần duyệt: {list}. |
| `cut.approvals.item` | {stage} by {by} on {date} | {stage}, {by} duyệt ngày {date} |
| `content.outline.unpunctuated` | The script has almost no sentence punctuation (often automatic captions), so its outline cannot be split into sentences. | Kịch bản gần như không có dấu câu (thường là phụ đề tự động), nên không tách được dàn ý thành từng câu. |
| `content.outline.tooFew` | Needs transcripts of at least {min} of the channel's videos to compare outlines; found {n}. | Cần transcript của ít nhất {min} video của kênh để so dàn ý; mới có {n}. |
| `content.outline.detail` | {pct}% same outline | trùng {pct}% dàn ý |
| `content.outline.detailEg` | {pct}% same outline, e.g. "{eg}" | trùng {pct}% dàn ý, ví dụ "{eg}" |
| `content.outline.hit` | This draft follows the same outline as {n} of the channel's {total} recent videos (at least {pct}% of its sentences in the same order and shape). | Bản nháp này đi theo cùng một dàn ý với {n} trong {total} video gần đây của kênh (ít nhất {pct}% số câu có cùng thứ tự và cùng dạng). |
| `content.outline.ok` | The closest of the channel's {total} recent videos shares {pct}% of the draft's outline. | Trong {total} video gần đây của kênh, video giống nhất trùng {pct}% dàn ý với bản nháp. |
| `content.outline.fix` | This draft follows the same outline as {list}. Build it from its own question and research: a different order, different evidence, a point your other videos did not make. | Bản nháp này đi theo cùng một dàn ý với {list}. Hãy dựng lại từ câu hỏi và phần tìm hiểu riêng của nó: thứ tự khác, bằng chứng khác, một ý mà các video khác của bạn chưa nói. |
| `content.copy.title` | Not a competitor's video re-read or reworded | Không đọc lại hay viết lại video của đối thủ |
| `content.copy.unreadable` | None of the {n} competing video(s) had a readable transcript. | Không đọc được transcript của video nào trong {n} video cạnh tranh. |
| `content.copy.quoteNote` | Quoted passages were not left out: {pct} of the script is quotation, more than commentary allows. | Các đoạn trích không được loại ra: {pct} kịch bản là trích dẫn, nhiều hơn mức mà việc bình luận cho phép. |
| `content.copy.verbatim` | {pct} of the script repeats "{label}" word for word (runs of {n}+ words, quotes left out). | {pct} kịch bản lặp lại nguyên văn "{label}" (các đoạn từ {n} từ trở lên, đã bỏ phần trích dẫn). |
| `content.copy.alike` | The script is close to {n} competing video(s) once reworded: {list}. Popular topics share facts and order, so this is a weak sign. | Kịch bản gần giống {n} video cạnh tranh nếu tính cả diễn đạt lại: {list}. Chủ đề phổ biến thường có chung thông tin và trình tự, nên đây là dấu hiệu yếu. |
| `content.copy.alikeItem` | "{label}" ({reworded} shared phrasing, {outline} same outline) | "{label}" (trùng {reworded} cách diễn đạt, trùng {outline} dàn ý) |
| `content.copy.ok` | Compared with {n} competing video(s): at most {verbatim} word for word and {reworded} shared phrasing. | Đã so với {n} video cạnh tranh: nhiều nhất trùng {verbatim} nguyên văn và {reworded} cách diễn đạt. |
| `content.copy.verbatimFix` | {pct} of the script repeats "{label}" word for word. Write it from your own research, and add what you think, found or tested. | {pct} kịch bản lặp lại nguyên văn "{label}". Hãy viết từ phần tìm hiểu của chính bạn, và thêm những gì bạn nghĩ, tìm ra hoặc đã tự thử. |
| `content.copy.alikeFix` | Check the script against these videos and build it from your own research and angle, not their order and phrasing. | Đối chiếu kịch bản với các video này, rồi dựng lại từ phần tìm hiểu và góc nhìn của bạn, đừng theo trình tự và cách diễn đạt của họ. |
| `content.copy.detail` | {reworded} shared phrasing, {outline} same outline | trùng {reworded} cách diễn đạt, trùng {outline} dàn ý |
| `content.count.title` | The script has as many items as the title promises | Kịch bản có đủ số mục như tiêu đề hứa |
| `content.count.mismatch` | The title promises {promised}; the script marks {items} item(s). | Tiêu đề hứa {promised}; kịch bản đánh số {items} mục. |
| `content.count.notCompared` | The title promises {promised}; the script does not clearly number its items, so the count was not compared. | Tiêu đề hứa {promised}; kịch bản không đánh số rõ các mục, nên chưa so số lượng. |
| `content.count.ok` | The title promises {promised} and the script marks {items}. | Tiêu đề hứa {promised} và kịch bản đánh số {items}. |
| `content.count.fix` | Make the title and the script agree: {items} in the title, or {promised} items in the script. | Sửa cho tiêu đề và kịch bản khớp nhau: ghi {items} trong tiêu đề, hoặc có đủ {promised} mục trong kịch bản. |
| `content.topic.title` | The script talks about what the title names | Kịch bản nói về điều tiêu đề nêu |
| `content.topic.missingOne` | The title names {list}; the script never mentions it. | Tiêu đề nêu {list}; kịch bản không hề nhắc tới. |
| `content.topic.missingMany` | The title names {list}; the script never mentions them. | Tiêu đề nêu {list}; kịch bản không hề nhắc tới. |
| `content.topic.ok` | Key words of the title found in the script: {found} of {n}. | Từ khóa của tiêu đề có trong kịch bản: {found} trong {n}. |
| `content.topic.fix` | Retitle the video for what the script covers, or cover what the title names. | Đặt lại tiêu đề theo đúng nội dung kịch bản, hoặc đưa điều tiêu đề nêu vào kịch bản. |
| `content.promise` | The title makes a strong promise ("{text}"): check that the script backs it with evidence. | Tiêu đề hứa rất mạnh ("{text}"): hãy xem kịch bản có bằng chứng cho lời hứa đó không. |
| `ads.note` | YouTube decides ad suitability from context. This is a word and topic check, not a prediction. | YouTube xét mức phù hợp với quảng cáo dựa trên ngữ cảnh. Đây là kiểm tra theo từ ngữ và chủ đề, không phải dự đoán. |
| `ads.reason.language` | language: the word lists are English only so far | ngôn ngữ: danh sách từ hiện chỉ có tiếng Anh |
| `ads.profanityParts` | Profanity in {n} of {parts} parts of the script. | Có từ tục ở {n} trong {parts} phần của kịch bản. |
| `strength.phrasing` | {pct}% of the script's words are in no passage of {n\|the earlier script\|the # earlier scripts} | {pct}% số từ của kịch bản không nằm trong đoạn nào của {n} kịch bản cũ |
| `strength.opening` | The opening shares no phrasing with any of {n\|the earlier script's opening\|the # earlier openings} | Phần mở đầu không trùng cách diễn đạt với phần mở đầu nào trong {n} phần mở đầu cũ |
| `strength.newest` | newest | mới nhất |
| `strength.title` | The title is not on the template of the channel's {n} newest titles | Tiêu đề không theo khuôn của {n} tiêu đề mới nhất của kênh |
| `strength.thumbnail` | The thumbnail looks like none of the channel's {n} newest thumbnails | Thumbnail không giống cái nào trong {n} thumbnail mới nhất của kênh |
| `history.none` | Nothing left to fix | Không còn gì cần sửa |
| `history.left` | {left} of {all\|# fix\|# fixes} left | Còn {left} trên {all} việc cần sửa |
| `detect.channelFlag` | --channel was given | đã thêm --channel |
| `detect.draftFlag` | --draft was given | đã thêm --draft |
| `detect.folder` | {target} is a folder | {target} là một thư mục |
| `detect.file` | {target} is a file | {target} là một file |
| `detect.channel` | {target} is a channel | {target} là một kênh |
| `detect.unlisted` | {target} is an unlisted video | {target} là video không công khai |
| `detect.public` | {target} is a public video, so its channel is checked | {target} là video công khai, nên kiểm tra kênh của nó |
| `link.captions.refused` | YouTube refused the captions read ({why}) | YouTube từ chối cho đọc phụ đề ({why}) |
| `link.captions.none` | the video has no captions yet; YouTube adds automatic captions some time after upload | video chưa có phụ đề; YouTube thêm phụ đề tự động sau khi đăng một thời gian |
| `link.captions.failed` | the video's captions could not be read | không đọc được phụ đề của video |
| `link.captions.failedWhy` | the video's captions could not be read ({why}) | không đọc được phụ đề của video ({why}) |
| `link.captions.noBrowser` | YouTube serves this video's captions only to a browser, and the browser route is off (--no-browser) | YouTube chỉ trả phụ đề của video này cho trình duyệt, mà cách đọc qua trình duyệt đang tắt (--no-browser) |
| `link.captionsOf` | captions of {id} | phụ đề của {id} |
| `vs.notYouTube` | {n} competing link(s) are not YouTube video links, so they were not compared with the script. | {n} link cạnh tranh không phải link video YouTube, nên không được so với kịch bản. |
| `vs.searchOff` | Competing videos were not searched (--no-search or fetch.search: false). Pass --vs <link> to compare the script with videos you chose. | Không tìm video cạnh tranh (--no-search hoặc fetch.search: false). Thêm --vs <link> để so kịch bản với những video bạn tự chọn. |
| `vs.searching` | Searching YouTube for competing videos | Đang tìm video cạnh tranh trên YouTube |
| `vs.searchRefused` | The search for competing videos was refused ({why}) Competitor copying was not checked, and nothing was retried. | Lượt tìm video cạnh tranh bị từ chối ({why}) Chưa kiểm tra việc sao chép đối thủ, và không thử lại. |
| `vs.searchFailed` | The search for competing videos failed ({why}) Competitor copying was not checked, and nothing was retried. | Lượt tìm video cạnh tranh bị lỗi ({why}) Chưa kiểm tra việc sao chép đối thủ, và không thử lại. |
| `vs.noneFound` | A YouTube search for "{title}" found no long videos from other channels in the last {years} years, so competitor copying was not checked. | Tìm "{title}" trên YouTube không thấy video dài nào của kênh khác trong {years} năm gần đây, nên chưa kiểm tra việc sao chép đối thủ. |
| `vs.foundApi` | Competing videos were found by searching YouTube for "{title}" from this machine with the Data API: {list}. --no-search turns this off. | Video cạnh tranh lấy từ kết quả tìm "{title}" trên YouTube, tìm từ máy này qua Data API: {list}. Thêm --no-search để tắt. |
| `vs.foundPage` | Competing videos were found by searching YouTube for "{title}" from this machine on the public search page: {list}. --no-search turns this off. | Video cạnh tranh lấy từ kết quả tìm "{title}" trên YouTube, tìm từ máy này trên trang tìm kiếm công khai: {list}. Thêm --no-search để tắt. |
| `vs.transcriptsRefused` | Transcripts of competing videos were refused ({why}) Nothing was retried. | Việc đọc transcript của video cạnh tranh bị từ chối ({why}) Không thử lại. |
| `vs.transcriptsFailed` | Transcripts of competing videos could not be read ({why}) Nothing was retried. | Không đọc được transcript của video cạnh tranh ({why}) Không thử lại. |
| `vs.unreadable` | no readable transcript | không có transcript đọc được |
| `vs.missing` | Not checked for copying, no readable transcript: {list}. | Chưa kiểm tra sao chép vì không có transcript đọc được: {list}. |
| `vs.partial` | Competitor transcripts were only partly read ({why}) YouTube may be limiting reads from this machine; run again later. | Transcript của đối thủ chỉ đọc được một phần ({why}) Có thể YouTube đang giới hạn lượt đọc từ máy này; hãy chạy lại sau. |
| `vs.noneRead` | None of the {n} competing videos gave a transcript. Either they have no captions, or YouTube is limiting reads from this machine; run again later before trusting "no copying found". | Không lấy được transcript của video nào trong {n} video cạnh tranh. Hoặc chúng không có phụ đề, hoặc YouTube đang giới hạn lượt đọc từ máy này; hãy chạy lại sau rồi hãy tin kết quả "không thấy sao chép". |
| `link.titleTemplate.title` | Title is not the channel's template | Tiêu đề không theo khuôn của kênh |
| `link.titleTemplate.hit` | The title follows the same template as {n} of the channel's {total} newest videos. | Tiêu đề theo cùng khuôn với {n} trong {total} video mới nhất của kênh. |
| `link.titleTemplate.ok` | The title does not share a template with the channel's {total} newest videos. | Tiêu đề không chung khuôn với {total} video mới nhất của kênh. |
| `link.titleTemplate.fix` | Write a title for what this video argues or shows, not the series template with a new noun. | Đặt tiêu đề theo điều video này lập luận hoặc cho thấy, đừng dùng khuôn của cả loạt rồi thay một danh từ. |
| `link.thumbnail.title` | Thumbnail is not a copy of the channel's layout | Thumbnail không chép bố cục của kênh |
| `link.thumbnail.message` | The thumbnail looks like {n} of the channel's {total} newest thumbnails. | Thumbnail giống {n} trong {total} thumbnail mới nhất của kênh. |
| `link.thumbnail.fix` | Make the thumbnail show what is new in this video, not the same layout with new text. | Hãy để thumbnail cho thấy cái mới của video này, đừng dùng lại bố cục cũ rồi thay dòng chữ. |
| `draft.head.nothing` | Nothing could be checked from what was given | Không kiểm tra được gì từ những gì bạn đưa vào |
| `draft.head.rewrite` | {n\|# passage\|# passages} to rewrite | {n} đoạn cần viết lại |
| `draft.head.fix` | {n\|# thing\|# things} to fix first | {n} điều cần sửa trước |
| `draft.head.noFlagsScript` | {noFlags} in this script | {noFlags} trong kịch bản này |
| `draft.head.noFlagsChecked` | {noFlags} in what was checked | {noFlags} trong những gì đã kiểm tra |
| `ads.level.full` | Likely full ads | Nhiều khả năng chạy đủ quảng cáo |
| `ads.level.mayLimited` | May be limited | Có thể bị hạn chế |
| `ads.level.limited` | Likely limited | Nhiều khả năng bị hạn chế |
| `ads.where.title` | title | tiêu đề |
| `ads.where.description` | description | mô tả |
| `ads.where.opening` | opening | phần mở đầu |
| `ads.where.script` | script | kịch bản |
| `ads.cat.strongProfanity` | strong profanity | từ tục nặng |
| `ads.cat.profanity` | profanity | từ tục |
| `ads.cat.occasionalProfanity` | occasional profanity | thỉnh thoảng có từ tục |
| `ads.cat.violence` | violence | bạo lực |
| `ads.cat.adult` | adult content | nội dung người lớn |
| `ads.cat.shocking` | shocking content | nội dung gây sốc |
| `ads.cat.harmful` | harmful acts | hành vi gây hại |
| `ads.cat.hateful` | hateful content | nội dung thù ghét |
| `ads.cat.drugs` | recreational drugs | ma túy và chất kích thích |
| `ads.cat.firearms` | firearms | súng đạn |
| `ads.cat.controversial` | controversial issues | vấn đề gây tranh cãi |
| `ads.cat.sensitive` | sensitive events | sự kiện nhạy cảm |
| `ads.cat.dishonest` | enabling dishonest behaviour | tiếp tay cho hành vi gian dối |
| `ads.cat.tobacco` | tobacco | thuốc lá |
| `ads.heading` | Ads on this video | Quảng cáo trên video này |
| `ads.lead` | Separate from the result above: it never changes the verdict or the fixes. | Phần này tách riêng khỏi kết quả ở trên: nó không bao giờ làm thay đổi kết luận hay danh sách cần sửa. |
| `draft.at` | at {time} | lúc {time} |
| `draft.matches` | matches | khớp với |
| `dh.mark.shared` | Also in "{label}" | Cũng có trong "{label}" |
| `dh.mark.figure` | A figure or date with no source in the table | Con số hoặc ngày tháng không có nguồn trong bảng |
| `dh.mark.stock` | A stock phrase | Cụm từ sáo mòn |
| `dh.mark.opening` | An opening unlike the channel's earlier ones | Phần mở đầu khác với các phần mở đầu cũ của kênh |
| `metric.sharedShare` | Phrasing shared with earlier scripts | Cách diễn đạt trùng với kịch bản cũ |
| `metric.titleSameTemplate` | Titles on the same template | Tiêu đề cùng khuôn |
| `metric.thumbnailsAlike` | Thumbnails alike | Thumbnail giống nhau |
| `metric.figuresSourced` | Figures with a source | Con số có nguồn |
| `metric.stockPhrases` | Stock phrases | Cụm từ sáo mòn |
| `dh.sheet.aria` | Since the first check | Từ lần kiểm tra đầu tiên |
| `dh.sheet.check` | Check {n} | Lần kiểm tra {n} |
| `dh.sheet.first` | first checked | lần đầu |
| `dh.sheet.last` | last | lần gần nhất |
| `dh.sheet.gone` | {n\|# fix\|# fixes} from last time {n\|is\|are} gone. | {n} việc cần sửa từ lần trước đã không còn. |
| `dh.sheet.toDo` | {n\|# fix\|# fixes} still to do. | Còn {n} việc cần sửa. |
| `dh.sheet.noneFires` | None of the rules checked fires now. | Hiện không quy tắc nào được kiểm tra báo lỗi. |
| `dh.sheet.firstSaid` | The first check said {first}; this one says {now}. | Lần đầu kết luận là {first}; lần này là {now}. |
| `dh.sheet.stamp` | Only the rules checked here · not a guarantee from YouTube | Chỉ các quy tắc được kiểm tra ở đây · không phải lời hứa từ YouTube |
| `dh.sheet.fixed` | Fixed since last time | Đã sửa từ lần trước |
| `dh.sheet.open` | Still open | Vẫn còn |
| `dh.sheet.new` | New this time | Mới xuất hiện lần này |
| `dh.yours` | What is yours | Phần của riêng bạn |
| `dh.note.shared` | {n\|# passage\|# passages} also in earlier scripts, under the repetition rule's limit: {list}. | {n} đoạn cũng có trong kịch bản cũ, còn dưới giới hạn của quy tắc lặp lại: {list}. |
| `dh.note.figures` | {n\|# figure or date\|# figures or dates} with no source in the table: {list}. Not required. | {n} con số hoặc ngày tháng không có nguồn trong bảng: {list}. Không bắt buộc. |
| `dh.note.stock` | {n\|# stock phrase\|# stock phrases}: {list}. A note only. | {n} cụm từ sáo mòn: {list}. Chỉ là ghi chú. |
| `dh.note.couldNotTell` | {n\|# thing\|# things} the tool could not tell | {n} điều công cụ không xác định được |
| `dh.notes` | Notes | Ghi chú |
| `dh.notesNever` | (they never change the result) | (không bao giờ làm thay đổi kết quả) |
| `dh.copyFix` | Copy fix list | Sao chép danh sách cần sửa |
| `dh.nothingBeside` | Nothing to add beside the script. | Không có gì để ghi thêm bên cạnh kịch bản. |
| `dh.comparedScripts` | {n\|# earlier script\|# earlier scripts} of the channel | {n} kịch bản cũ của kênh |
| `dh.comparedThumbnails` | {n} newest thumbnails | {n} thumbnail mới nhất |
| `dh.comparedTitles` | {n} newest titles | {n} tiêu đề mới nhất |
| `dh.bar.new` | {pct} of the phrasing is new to the channel | {pct} cách diễn đạt là mới với kênh |
| `dh.bar.aria` | {new} new, {shared} shared | {new} mới, {shared} trùng |
| `dh.bar.sharedWith` | {pct} shared, most with "{label}" | {pct} trùng, nhiều nhất với "{label}" |
| `dh.bar.shared` | {pct} shared | {pct} trùng |
| `dh.bar.none` | No passage of 12 words or more is shared | Không có đoạn nào từ 12 từ trở lên bị trùng |
| `dh.noScript` | No script was read: {reason}. | Không đọc được kịch bản: {reason}. |
| `dh.noneGiven` | none was given | chưa đưa vào |
| `dh.limit.estimated` | Times marked ~ are estimated at 150 words a minute from the word count; captions give real times. | Các mốc thời gian có dấu ~ là ước tính từ số từ, theo tốc độ 150 từ mỗi phút; phụ đề thì cho mốc thời gian thật. |
| `dh.limit.marks` | Marks show where measured findings sit. The tool writes no rewrite of its own and does not guess whether text was written by a model. | Các chỗ đánh dấu cho biết vị trí của những gì đo được. Công cụ không tự viết lại đoạn nào và không đoán chữ có phải do mô hình AI viết hay không. |
| `dh.pageTitle` | Unslop draft check: {title} | Unslop kiểm tra bản nháp: {title} |
| `dh.unlisted` | Unlisted draft | Bản nháp không công khai |
| `dh.draft` | Draft | Bản nháp |
| `dh.checked` | checked | kiểm tra ngày |
| `dh.comparedWith` | compared with {list} | so với {list} |
| `dh.legend` | Legend | Chú thích |
| `dh.legend.opening` | Opening new to the channel | Phần mở đầu mới với kênh |
| `dh.legend.shared` | Also in an earlier script | Cũng có trong một kịch bản cũ |
| `dh.legend.figure` | Figure or date with no source (a note) | Con số hoặc ngày tháng không có nguồn (ghi chú) |
| `dh.legend.stock` | Stock phrase (a note) | Cụm từ sáo mòn (ghi chú) |
| `dh.aria.script` | The script | Kịch bản |
| `dh.aria.beside` | Beside the script | Bên cạnh kịch bản |
| `dh.questions` | {n} questions for a reviewer | {n} câu hỏi cho người duyệt |
| `dh.questionsLead` | They never change the result. Through an agent, the agent answers them; in a terminal run they are left for someone who did not make this video. | Các câu hỏi này không bao giờ làm thay đổi kết quả. Khi chạy qua trợ lý AI, trợ lý sẽ trả lời; khi chạy trong terminal, chúng được dành cho một người không tham gia làm video này. |
| `dh.everyCheck` | Every check, and its limits | Tất cả các mục kiểm tra, và giới hạn của chúng |
| `dh.col.stage` | Stage | Bước |
| `dh.col.check` | Check | Mục kiểm tra |
| `dh.print` | Print or save as PDF | In hoặc lưu thành PDF |
| `dh.frag.nothing` | Nothing needs fixing in what was checked. | Trong những gì đã kiểm tra, không có gì cần sửa. |
| `dh.frag.new` | {pct} of the phrasing new to the channel | {pct} cách diễn đạt là mới với kênh |
| `dh.frag.measuredOnly` | measured rules only | chỉ tính các quy tắc đã đo |
| `dh.frag.yours` | Yours | Của bạn |
| `history.done` | {done} of {all\|# fix\|# fixes} done | Đã sửa {done} trên {all} việc |
| `history.noFixes` | no fixes before or now | trước đây và bây giờ đều không có việc cần sửa |
| `history.line` | Since check 1 ({date}): {list}. This is check {run}. | Từ lần kiểm tra 1 ({date}): {list}. Đây là lần kiểm tra thứ {run}. |
| `dmd.col.question` | Question | Câu hỏi |
| `gate.col.verdict` | Verdict | Kết luận |
| `dmd.col.note` | Note | Ghi chú |
| `gate.flaggedByEngine` | (flagged by the engine) | (do công cụ đánh dấu) |
| `gate.notAnswered` | not answered | chưa trả lời |
| `gate.heading` | Unslop video gate: {stage} stage, {draft} | Unslop video gate: bước {stage}, {draft} |
| `gate.noneFired` | none of the rules checked at this stage fired | không quy tắc nào được kiểm tra ở bước này báo lỗi |
| `gate.checks` | Checks | Các mục kiểm tra |
| `gate.col.type` | Type | Loại |
| `gate.judgments` | Judgment items (for a reviewer who did not make this draft) | Câu hỏi đánh giá (dành cho người duyệt không tham gia làm bản nháp này) |
| `gate.pageTitle` | Unslop video gate: {draft} | Unslop video gate: {draft} |
| `titleFrom.flag` | from --title | từ --title |
| `titleFrom.pitch` | from the pitch | từ phần đề xuất |
| `titleFrom.script` | from the script; change with --title | từ kịch bản; đổi bằng --title |
| `titleFrom.fileName` | from the file name; change with --title | từ tên file; đổi bằng --title |
| `titleFrom.videoPage` | from the video page | từ trang video |
| `ads.headingMd` | Ads on this video (separate from the result above) | Quảng cáo trên video này (tách riêng khỏi kết quả ở trên) |
| `draft.headline` | Draft check: {reason} | Kiểm tra bản nháp: {reason} |
| `dmd.matches` | Matches {video}{at}. | Khớp với {video}{at}. |
| `dmd.figures` | {n} figure(s) or date(s) with no source in the table: {list}. Not required. | {n} con số hoặc ngày tháng không có nguồn trong bảng: {list}. Không bắt buộc. |
| `dmd.stock` | {n} stock phrase(s): {list}. | {n} cụm từ sáo mòn: {list}. |
| `dmd.since` | Since check 1: {headline} | Từ lần kiểm tra 1: {headline} |
| `dmd.sinceLine` | Check {run}, first checked {date}. The first check said {first}; this one says {now}. | Lần kiểm tra thứ {run}, lần đầu vào ngày {date}. Lần đầu kết luận là {first}; lần này là {now}. |
| `dmd.fixed` | fixed | đã sửa |
| `dmd.open` | still open | vẫn còn |
| `dmd.new` | new | mới |
| `dmd.title` | Title: "{title}" ({from}). | Tiêu đề: "{title}" ({from}). |
| `dmd.noneFired` | none of the rules checked fired | không quy tắc nào được kiểm tra báo lỗi |
| `dmd.nothingChecked` | nothing could be checked from what was given | không kiểm tra được gì từ những gì đã đưa vào |
| `dmd.phrasing` | {pct}% of the phrasing is new to the channel (compared with {n\|# earlier script\|# earlier scripts}) | {pct}% cách diễn đạt là mới với kênh (so với {n} kịch bản cũ) |
| `dmd.sharedMost` | {pct}% is shared, most with "{label}" | {pct}% trùng, nhiều nhất với "{label}" |
| `dmd.notCheckedYet` | Not checked yet ({reason}) | Chưa kiểm tra ({reason}) |
| `dmd.sharedHeading` | Shared with earlier scripts | Trùng với kịch bản cũ |
| `dmd.alsoIn` | also in {where} | cũng có trong {where} |
| `dmd.anEarlier` | an earlier script | một kịch bản cũ |
| `dmd.questions` | {n} questions for a reviewer (they never change the result) | {n} câu hỏi cho người duyệt (không bao giờ làm thay đổi kết quả) |
| `dmd.col.answer` | Answer | Trả lời |
| `dmd.estimated` | Times marked ~ are estimated at 150 words a minute from the word count. | Các mốc thời gian có dấu ~ là ước tính từ số từ, theo tốc độ 150 từ mỗi phút. |

## explain (71)

| Key | English | Vietnamese |
|---|---|---|
| `explain.title-templating.title` | Title templating | Tiêu đề theo khuôn |
| `explain.title-templating.how` | Titles are lowercased and numbers become '#'. Two titles are a template pair when their longest common word sequence covers at least pairSimilarity of the longer title AND contains at least minSharedContentTokens content words (not function words). Pairs are grouped; the score comes from the share of recent titles in the largest group of 3 or more. On its own this signal never drops below REVIEW: it only becomes a FAIL when script repetition confirms it, and it is cleared when scripts are shown to differ. A second pass finds the phrase of three to six words (at least two content words, the channel's own name ignored) repeated in the most titles, wherever it sits: a suffix, a segment after '\|', or the same hashtags. The larger of the two groups is reported. When no single template reaches three videos, small templates of two or more videos are added together: if two or more of them cover reviewShare of the titles, that is a flag (never more than a flag). Titles that differ only by a number, such as Part 1 and Part 2, are a multi-part video and are left out. Two videos with exactly the same title are flagged whatever their share. In the channel result this signal standing alone is a note: it sets the verdict only when script repetition is also flagged, or when titles and thumbnails are flagged together. | Tiêu đề được chuyển về chữ thường và con số thành '#'. Hai tiêu đề là một cặp cùng khuôn khi chuỗi từ chung dài nhất của chúng phủ ít nhất pairSimilarity của tiêu đề dài hơn VÀ chứa ít nhất minSharedContentTokens từ có nghĩa (không phải hư từ). Các cặp được gom nhóm; điểm lấy từ tỷ lệ tiêu đề gần đây nằm trong nhóm lớn nhất có từ 3 tiêu đề trở lên. Tự nó, tín hiệu này không bao giờ xuống dưới REVIEW: nó chỉ thành FAIL khi kịch bản lặp lại xác nhận, và được gỡ khi kịch bản được chứng minh là khác nhau. Lượt thứ hai tìm cụm từ ba đến sáu từ (ít nhất hai từ có nghĩa, bỏ qua tên kênh) lặp lại trong nhiều tiêu đề nhất, ở bất kỳ vị trí nào: phần đuôi, đoạn sau dấu '\|', hoặc cùng các hashtag. Nhóm lớn hơn trong hai nhóm được báo cáo. Khi không khuôn nào đạt ba video, các khuôn nhỏ từ hai video trở lên được cộng lại: nếu từ hai khuôn trở lên phủ reviewShare số tiêu đề, đó là một dấu hiệu (không bao giờ hơn mức dấu hiệu). Tiêu đề chỉ khác nhau ở một con số, như Phần 1 và Phần 2, là video nhiều phần và được loại ra. Hai video có tiêu đề giống hệt nhau thì bị đánh dấu, bất kể tỷ lệ là bao nhiêu. Trong kết quả kênh, tín hiệu này đứng một mình chỉ là ghi chú: nó chỉ quyết định kết luận khi kịch bản lặp lại cũng bị đánh dấu, hoặc khi tiêu đề và thumbnail cùng bị đánh dấu. |
| `explain.title-templating.fp` | A question series such as 'Why do we ...?' is not a template here, because the shared frame is only function words. A branded series prefix ('Deep Dive: ...') can still be flagged; supply transcripts to clear it. | Một loạt câu hỏi như 'Vì sao chúng ta ...?' không bị coi là khuôn ở đây, vì phần khung chung chỉ là hư từ. Tiền tố thương hiệu của một loạt video ('Deep Dive: ...') vẫn có thể bị đánh dấu; hãy đưa transcript vào để gỡ. |
| `explain.title-templating.basis` | Weak. The policy page says reviewers may look at titles, thumbnails and descriptions, and that content should not look template-made, but no official example names title patterns. Creators who lost monetization often guess titles were the cause; YouTube has not confirmed it. That is why this signal is only a flag. | Yếu. Trang chính sách nói người xét duyệt có thể xem tiêu đề, thumbnail và mô tả, và nội dung không nên trông như làm theo khuôn, nhưng không có ví dụ chính thức nào nêu kiểu tiêu đề. Những nhà sáng tạo bị mất kiếm tiền thường đoán nguyên nhân là tiêu đề; YouTube chưa xác nhận điều đó. Vì vậy tín hiệu này chỉ là dấu hiệu. |
| `explain.thumbnail-similarity.title` | Look-alike thumbnails | Thumbnail na ná nhau |
| `explain.thumbnail-similarity.how` | When a channel is fetched, each video's public thumbnail (320 x 180) is read and reduced to a 64-bit perceptual hash: the picture is shrunk to 32 x 32 greyscale and its 64 lowest frequencies are each written as one bit, above or below their median. Only the hash is kept, in the snapshot. Two thumbnails count as one layout when their hashes differ in at most maxDistance bits; unrelated pictures differ in about 32. The rule's internal strength (never shown) comes from the share of thumbnails in the largest group that all sit within maxDistance of one thumbnail. Like title templating, this signal never drops below a flag by itself, and it is cleared when scripts are shown to differ. In the channel result this signal standing alone is a note: it sets the verdict only when script repetition is also flagged, or when titles and thumbnails are flagged together. | Khi tải dữ liệu một kênh, thumbnail công khai của mỗi video (320 x 180) được đọc và rút gọn thành một mã băm cảm nhận 64 bit: hình được thu nhỏ về 32 x 32 thang xám và 64 tần số thấp nhất của nó được ghi mỗi cái một bit, trên hoặc dưới trung vị. Chỉ mã băm được giữ lại, trong snapshot. Hai thumbnail được coi là một bố cục khi mã băm khác nhau tối đa maxDistance bit; hai hình không liên quan khác nhau khoảng 32 bit. Độ mạnh nội bộ của quy tắc (không bao giờ hiển thị) lấy từ tỷ lệ thumbnail trong nhóm lớn nhất mà tất cả đều nằm trong khoảng maxDistance so với một hình. Giống tiêu đề theo khuôn, tín hiệu này tự nó không bao giờ xuống dưới mức dấu hiệu, và được gỡ khi kịch bản được chứng minh là khác nhau. Trong kết quả kênh, tín hiệu này đứng một mình chỉ là ghi chú: nó chỉ quyết định kết luận khi kịch bản lặp lại cũng bị đánh dấu, hoặc khi tiêu đề và thumbnail cùng bị đánh dấu. |
| `explain.thumbnail-similarity.fp` | A series that reuses one background with only the episode text changed is flagged; supply transcripts to clear it. The same font, colours or logo on different pictures is not flagged: the hash follows the overall picture, not the brand details. Videos with no custom thumbnail use a frame of the video, so a channel that films one fixed scene can match. | Một loạt video dùng lại cùng một nền và chỉ đổi chữ của tập bị đánh dấu; hãy đưa transcript vào để gỡ. Cùng phông chữ, màu hoặc logo trên các hình khác nhau không bị đánh dấu: mã băm theo tổng thể bức hình, không theo chi tiết thương hiệu. Video không có thumbnail tự chọn dùng một khung hình của video, nên kênh quay một bối cảnh cố định có thể bị trùng. |
| `explain.thumbnail-similarity.basis` | Weak. The policy page lists thumbnails among the metadata reviewers may look at, but no official example names thumbnail layouts, and the distance threshold is our own. That is why this signal is only a flag. | Yếu. Trang chính sách liệt kê thumbnail trong số siêu dữ liệu mà người xét duyệt có thể xem, nhưng không có ví dụ chính thức nào nêu bố cục thumbnail, và ngưỡng khoảng cách là của chúng tôi. Vì vậy tín hiệu này chỉ là dấu hiệu. |
| `explain.visual-reuse.title` | Reused footage | Cảnh quay dùng lại |
| `explain.visual-reuse.how` | For each sampled video, Unslop reads the small preview pictures YouTube shows over the progress bar (public storyboard sheets from the image host: one frame every 1 to 10 seconds depending on the video's length, usually 40 to 300 frames a video). The video itself is never downloaded. Each frame is reduced to a 64-bit perceptual hash and the picture is dropped; flat frames such as a black card are ignored. Frames within maxDistance bits are one shot. The first and last edgeSeconds of a video are left out, and up to five shots that appear in half of the channel's videos or more are treated as branding. The rule's internal strength (never shown) comes from the average share of a video's frames whose shot also appears in another video of the channel, and stops short of High risk, so the rule is Low risk at most. Still pictures are measured by the still-frames signal. In the channel result this signal standing alone is a note. | Với mỗi video trong mẫu, Unslop đọc các hình xem trước nhỏ mà YouTube hiện trên thanh tiến trình (các tấm storyboard công khai từ máy chủ ảnh: một khung hình mỗi 1 đến 10 giây tùy độ dài video, thường 40 đến 300 khung mỗi video). Bản thân video không bao giờ được tải về. Mỗi khung hình được rút gọn thành mã băm cảm nhận 64 bit và hình bị bỏ đi; khung hình phẳng như màn đen được bỏ qua. Các khung hình cách nhau trong vòng maxDistance bit là một cảnh. edgeSeconds đầu và cuối video được loại ra, và tối đa năm cảnh xuất hiện ở từ một nửa số video của kênh trở lên được coi là nhận diện thương hiệu. Độ mạnh nội bộ của quy tắc (không bao giờ hiển thị) lấy từ tỷ lệ trung bình khung hình của một video có cảnh cũng xuất hiện ở video khác của kênh, và không vượt quá Rủi ro thấp. Hình tĩnh được đo bằng tín hiệu hình tĩnh. Trong kết quả kênh, tín hiệu này đứng một mình chỉ là ghi chú. |
| `explain.visual-reuse.fp` | A studio channel that cuts between more than five fixed camera angles in every video can look like shared footage. A series that replays a long recap of earlier episodes is counted as shared. Preview frames are small and seconds apart, so fast cuts and short reused clips are missed. | Một kênh quay studio chuyển qua lại hơn năm góc máy cố định trong mọi video có thể trông như dùng chung cảnh quay. Một loạt video chiếu lại đoạn tóm tắt dài các tập trước bị tính là dùng chung. Khung hình xem trước nhỏ và cách nhau vài giây, nên cảnh cắt nhanh và đoạn dùng lại ngắn bị bỏ sót. |
| `explain.visual-reuse.basis` | Medium for the policy, weak for the numbers. Reused content and videos that look alike are named in the policy, but YouTube publishes no share, the distance threshold is our own and it has not been checked against outcomes yet. That is why this signal is only a flag. | Trung bình về chính sách, yếu về con số. Nội dung dùng lại và video trông giống nhau được nêu trong chính sách, nhưng YouTube không công bố tỷ lệ nào, ngưỡng khoảng cách là của chúng tôi và chưa được đối chiếu với kết quả thực tế. Vì vậy tín hiệu này chỉ là dấu hiệu. |
| `explain.still-frames.title` | Still frames | Hình tĩnh |
| `explain.still-frames.how` | Uses the same preview frames as reused footage, with the first and last edgeSeconds left out; nothing new is read. A run is consecutive frames within maxDistance bits of the run's first frame. A held picture is a run of at least minHoldSeconds (at least 2 frames). Different held pictures are clustered across the whole video, so a fixed camera that drifts and comes back, or a cutaway back to the same frame, stays one picture. A video is slideshow-like when held pictures fill videoShare of it and it has at least max(3, ceil(minDistinctPer10Min x minutes / 10)) different ones. By default it is reported as Info, being calibrated, and never changes the result (thresholds.stillFrames.scored is false). With scoring on, the internal strength (never shown) comes from the share of sampled videos that are slideshow-like and stops short of High risk, so the rule is Low risk at most. Videos of a minute or less and videos with under 10 frames are left out; under 5 usable videos it is Not measured. Music channels get Info. In the channel result this signal standing alone is a note. | Dùng cùng các khung hình xem trước như cảnh quay dùng lại, loại edgeSeconds đầu và cuối; không đọc thêm gì mới. Một chuỗi là các khung hình liên tiếp nằm trong khoảng maxDistance bit so với khung đầu của chuỗi. Một hình đứng yên là chuỗi dài ít nhất minHoldSeconds (ít nhất 2 khung). Các hình đứng yên khác nhau được gom nhóm trên toàn video, nên một góc máy cố định trôi đi rồi quay lại, hoặc một cảnh cắt rồi quay về cùng khung hình, vẫn tính là một hình. Một video được coi là kiểu slideshow khi hình đứng yên chiếm videoShare thời lượng và có ít nhất max(3, ceil(minDistinctPer10Min x số phút / 10)) hình khác nhau. Mặc định nó được báo cáo là Thông tin, đang hiệu chỉnh, và không bao giờ làm thay đổi kết quả (thresholds.stillFrames.scored là false). Khi bật tính điểm, độ mạnh nội bộ (không bao giờ hiển thị) lấy từ tỷ lệ video trong mẫu kiểu slideshow và không vượt quá Rủi ro thấp. Video từ một phút trở xuống và video dưới 10 khung hình được loại ra; dưới 5 video dùng được thì là Chưa đo. Kênh âm nhạc nhận Thông tin. Trong kết quả kênh, tín hiệu này đứng một mình chỉ là ghi chú. |
| `explain.still-frames.fp` | Code cannot tell who made the pictures: a story the creator illustrated, which YouTube allows, is measured the same as a generated slideshow. That is why it is only a flag and the fix says still pictures are allowed. A lecture made of slides held under narration also counts. | Code không biết ai làm ra các bức hình: một câu chuyện do chính nhà sáng tạo vẽ minh họa, điều YouTube cho phép, được đo giống như một slideshow tạo bằng AI. Vì vậy nó chỉ là dấu hiệu và phần cách sửa nói hình tĩnh là được phép. Một bài giảng gồm các slide đứng yên dưới lời dẫn cũng bị tính. |
| `explain.still-frames.basis` | Weak. Mass-produced, generic content is named in the policy, but held pictures are not. On the 59 scorable popularity-matched pairs (0.3.0, 2026-12-07) the share of slideshow-like videos pointed the right way but did not separate: higher on the not-monetized channel in 16 pairs, lower in 9, tied in 23 (sign test p 0.23, AUC 0.60), no better than the raw still share (30 / 19, p 0.15, AUC 0.64). At a 0.5 share it would flag 3 of 48 not-monetized and 1 of 52 monetized channels. That is why it is not scored yet. | Yếu. Nội dung chung chung, sản xuất hàng loạt được nêu trong chính sách, nhưng hình đứng yên thì không. Trên 59 cặp kênh có độ nổi tiếng tương đương tính điểm được (0.3.0, 2026-12-07), tỷ lệ video kiểu slideshow đi đúng hướng nhưng chưa phân biệt được: cao hơn ở kênh không kiếm tiền trong 16 cặp, thấp hơn trong 9, bằng nhau trong 23 (kiểm định dấu p 0.23, AUC 0.60), không tốt hơn tỷ lệ hình tĩnh thô (30 / 19, p 0.15, AUC 0.64). Ở tỷ lệ 0.5 nó sẽ đánh dấu 3 trong 48 kênh không kiếm tiền và 1 trong 52 kênh đang kiếm tiền. Vì vậy nó chưa được tính điểm. |
| `explain.viewer-complaints.title` | Viewer complaints | Người xem phàn nàn |
| `explain.viewer-complaints.how` | For each sampled video, Unslop reads the first page of public comments (about 20, most relevant first; no author names are kept). A comment counts as a complaint when it matches a fixed English word list for one of four things: made by AI, reuploaded or copied, the same every time, misleading title. A video counts when at least minPerVideo of its comments complain. The rule's internal strength (never shown) comes from the share of such videos and stops short of High risk, so the rule is Low risk at most. In the channel result this signal standing alone is a note. | Với mỗi video trong mẫu, Unslop đọc trang bình luận công khai đầu tiên (khoảng 20, liên quan nhất trước; không giữ tên người viết). Một bình luận được tính là phàn nàn khi khớp với danh sách từ tiếng Anh cố định cho một trong bốn điều: làm bằng AI, đăng lại hoặc sao chép, lần nào cũng giống nhau, tiêu đề gây hiểu lầm. Một video được tính khi ít nhất minPerVideo bình luận của nó là phàn nàn. Độ mạnh nội bộ của quy tắc (không bao giờ hiển thị) lấy từ tỷ lệ những video như vậy và không vượt quá Rủi ro thấp. Trong kết quả kênh, tín hiệu này đứng một mình chỉ là ghi chú. |
| `explain.viewer-complaints.fp` | Viewers can be wrong, sarcastic or organised against a channel, and a video about AI or about plagiarism draws these words without being a complaint. An AI voice is not against any policy by itself. Comments in other languages are not recognised. Treat the quoted comments as something to read, not as proof. | Người xem có thể sai, mỉa mai hoặc hùa nhau chống một kênh, và một video về AI hay về đạo nhái sẽ có những từ này mà không phải phàn nàn. Giọng AI tự nó không vi phạm chính sách nào. Bình luận bằng ngôn ngữ khác không được nhận ra. Hãy coi các bình luận được trích là thứ để đọc, không phải bằng chứng. |
| `explain.viewer-complaints.basis` | Weak. No policy mentions comments. They are included because viewers often notice reuse and repetition before anyone else, and they carry the lowest weight of any signal. | Yếu. Không chính sách nào nhắc tới bình luận. Chúng được đưa vào vì người xem thường nhận ra việc dùng lại và lặp lại trước bất kỳ ai, và chúng có trọng số thấp nhất trong mọi tín hiệu. |
| `explain.script-repetition.title` | Script repetition | Kịch bản lặp lại |
| `explain.script-repetition.how` | Each transcript is tokenized; numbers become '#' and proper nouns become '@'. Shingles (word sequences of shingleSize) that sit in the first or last introOutroWords (at most a quarter of the script each) of at least half the scripts are dropped, because a shared intro and outro is allowed. Similarity is the Jaccard overlap of the remaining shingles. The rule's internal strength (never shown) comes from the average, over all scripts, of each script's similarity to its closest sibling. Where transcripts come from, in order: your files (--transcripts), this machine's cache, the public caption track, then the transcript panel of the public video page read in the installed Chrome (hidden, temporary profile). A browser read that comes back empty is tried once more, never after a refusal, before the video counts as having no captions; a video page that could not be read is never counted as having no captions. When more than half of the wanted transcripts could not be read, the report is marked partial. Fetched transcripts cover about fetch.transcriptSample videos spread over the whole upload history. A result that rests on fetched captions is Low risk at most; only your own files can make it High risk. A transcript under 50 words (a jingle, a one-line short) is too short to compare and is counted apart. With fewer than two usable transcripts the signal reads Not measured, with the reason. | Mỗi transcript được tách từ; con số thành '#' và danh từ riêng thành '@'. Các shingle (chuỗi shingleSize từ) nằm trong introOutroWords đầu hoặc cuối (mỗi phần tối đa một phần tư kịch bản) của ít nhất một nửa số kịch bản bị bỏ, vì phần mở đầu và kết thúc chung là được phép. Độ giống là độ chồng Jaccard của các shingle còn lại. Độ mạnh nội bộ của quy tắc (không bao giờ hiển thị) lấy từ trung bình, trên mọi kịch bản, độ giống của mỗi kịch bản với kịch bản gần nó nhất. Transcript lấy từ, theo thứ tự: file của bạn (--transcripts), cache trên máy này, track phụ đề công khai, rồi bảng transcript của trang video công khai đọc trong Chrome đã cài (ẩn, hồ sơ tạm). Một lần đọc qua trình duyệt trả về rỗng được thử thêm một lần, không bao giờ sau khi bị từ chối, trước khi video bị tính là không có phụ đề; trang video không đọc được không bao giờ bị tính là không có phụ đề. Khi hơn một nửa số transcript cần lấy không đọc được, báo cáo được ghi là một phần. Transcript tải về phủ khoảng fetch.transcriptSample video rải khắp lịch sử đăng. Kết quả dựa trên phụ đề tải về tối đa là Rủi ro thấp; chỉ file của chính bạn mới có thể dẫn tới Rủi ro cao. Transcript dưới 50 từ (một đoạn nhạc hiệu, một short một dòng) quá ngắn để so và được đếm riêng. Có ít hơn hai transcript dùng được thì tín hiệu là Chưa đo, kèm lý do. |
| `explain.script-repetition.fp` | Very short transcripts (under 50 words) are ignored. Recurring segments in the middle of videos (a sponsor read) raise similarity slightly. Automatic captions mishear words and do not always capitalise names, so swapped names are masked less reliably and a reused outline can measure lower on captions than on the script itself: a clean result on captions is weaker than one on your files. | Transcript rất ngắn (dưới 50 từ) bị bỏ qua. Các đoạn lặp lại ở giữa video (một đoạn đọc tài trợ) làm độ giống tăng nhẹ. Phụ đề tự động nghe nhầm từ và không phải lúc nào cũng viết hoa tên riêng, nên tên bị thay thế được che kém tin cậy hơn và một dàn ý dùng lại có thể đo được thấp hơn trên phụ đề so với trên chính kịch bản: kết quả sạch trên phụ đề yếu hơn kết quả trên file của bạn. |
| `explain.script-repetition.basis` | Strong. Official examples of what is not allowed: similar content with minimal variation across videos, and templated storylines. Official example of what is allowed: the same intro and outro when the bulk of the content differs. | Mạnh. Ví dụ chính thức về điều không được phép: nội dung giống nhau với khác biệt tối thiểu giữa các video, và mạch truyện theo khuôn. Ví dụ chính thức về điều được phép: cùng phần mở đầu và kết thúc khi phần lớn nội dung khác nhau. |
| `explain.mass-production.title` | Mass-production patterns | Dấu hiệu sản xuất hàng loạt |
| `explain.mass-production.how` | Counts uploads published less than burstMinutes after the previous one, the most uploads in a single day, and descriptions with fewer than minUniqueChars characters that are not boilerplate shared with most other videos. Also counts videos that went up perDayBurst or more within any 24 hours (flagged at perDayShareReview of the videos). Daily bursts, many uploads in a day and boilerplate descriptions each cap the score at 60, and two or three of them together do not lower it further: they are weak signs of the same thing, so they count as one flag. Bursts drive the score; many uploads per day or boilerplate descriptions cap it at REVIEW. Uniform video length is reported but not scored. | Đếm các lần đăng cách lần trước chưa tới burstMinutes, số video đăng nhiều nhất trong một ngày, và phần mô tả có ít hơn minUniqueChars ký tự không phải đoạn mẫu dùng chung với phần lớn video khác. Cũng đếm video được đăng thành đợt từ perDayBurst video trở lên trong 24 giờ bất kỳ (đánh dấu khi chiếm perDayShareReview số video). Đăng thành đợt trong ngày, đăng nhiều video một ngày và mô tả theo mẫu, mỗi thứ giới hạn điểm ở 60, và hai hay ba thứ cùng lúc không hạ thêm: chúng là dấu hiệu yếu của cùng một điều, nên tính là một dấu hiệu. Đăng dồn dập quyết định điểm; nhiều video mỗi ngày hoặc mô tả theo mẫu giới hạn ở REVIEW. Độ dài video đồng đều được báo cáo nhưng không tính điểm. |
| `explain.mass-production.fp` | A channel that uploads a back catalogue in one sitting will show bursts once. News and live-clip channels legitimately post several times a day; the daily rule is Low risk at most, never High risk. | Một kênh đăng một lượt toàn bộ video cũ sẽ có đợt dồn dập một lần. Kênh tin tức và kênh cắt clip trực tiếp đăng nhiều lần một ngày là chính đáng; quy tắc theo ngày tối đa là Rủi ro thấp, không bao giờ là Rủi ro cao. |
| `explain.mass-production.basis` | Medium. The Spam policy gives the example of channels churning out high volumes of similar AI content with minimal changes. No official number exists for upload frequency. | Trung bình. Chính sách spam đưa ví dụ về các kênh liên tục tung ra số lượng lớn nội dung AI giống nhau với thay đổi tối thiểu. Không có con số chính thức nào về tần suất đăng. |
| `explain.sensitive-persona.title` | Expert persona on sensitive topics | Đóng vai chuyên gia về chủ đề nhạy cảm |
| `explain.sensitive-persona.how` | Flags a video when its title, description or transcript both touches a health, legal, financial or political topic and uses wording that claims professional authority ('as a doctor', 'my patients'). One hit is REVIEW; a share of failShare or more is FAIL. Set channel.hostIsCredentialedHuman to turn this off for a real expert. | Đánh dấu một video khi tiêu đề, mô tả hoặc transcript của nó vừa chạm tới chủ đề sức khỏe, pháp luật, tài chính hoặc chính trị, vừa dùng câu chữ tự nhận là chuyên gia ('as a doctor', 'my patients'). Một lần trúng là REVIEW; tỷ lệ từ failShare trở lên là FAIL. Đặt channel.hostIsCredentialedHuman để tắt quy tắc này cho một chuyên gia thật. |
| `explain.sensitive-persona.fp` | Quoting a professional ('as a doctor told us') can match. The persona-authenticity judgment item settles it. | Trích lời một chuyên gia ('as a doctor told us') có thể bị trúng. Câu hỏi đánh giá về tính xác thực của nhân vật sẽ quyết định. |
| `explain.sensitive-persona.basis` | Strong. The policy names AI personas presenting as human experts on health, legal, financial or political topics, with examples (an AI doctor, AI hosts giving investment tips, AI personas giving legal advice). | Mạnh. Chính sách nêu các nhân vật AI tự giới thiệu là chuyên gia con người về sức khỏe, pháp luật, tài chính hoặc chính trị, kèm ví dụ (một bác sĩ AI, người dẫn AI đưa lời khuyên đầu tư, nhân vật AI tư vấn pháp lý). |
| `explain.human-signals.title` | Signs of real human work | Dấu hiệu có người thật làm |
| `explain.human-signals.how` | Share of descriptions that link to an outside reference specific to that video, or list references in words under a Sources heading. Not counted: social, video, shop, funding, link-in-bio and shortened links; domains linked from the channel's About page; any line or link repeated under at least half of the videos ('watch next', 'get my book'). Also reports descriptions carrying a correction and whether the About page has text. The channel's genre decides what missing sources mean: the YouTube category the creator picked on more than half of the sampled videos (Education, Science & Technology, News & Politics: factual; Film & Animation, Entertainment, Comedy, Gaming: story; Music: music), else fixed genre words in titles, descriptions and transcripts with the same majority rule, else 'not clear'. Categories come from the video pages the sample already loads; with --no-frames and --no-comments together, or --feed-only, those pages are not loaded and the genre comes from words only. --genre or channel.genre overrides it. Below factualNoteShare of sampled videos citing sources, a factual channel gets a Low risk finding that is always shown as a note and never changes the result, because YouTube's policies do not require sources. Story and music channels are told sources are not expected. On a factual or unclear channel, shared footage also asks for credits unless half the descriptions carry a credit line. | Tỷ lệ phần mô tả có link tới một tài liệu bên ngoài dành riêng cho video đó, hoặc liệt kê tài liệu bằng chữ dưới tiêu đề Sources. Không tính: link mạng xã hội, video, cửa hàng, gây quỹ, link-in-bio và link rút gọn; tên miền được dẫn từ trang Giới thiệu của kênh; bất kỳ dòng hay link nào lặp lại dưới ít nhất một nửa số video ('watch next', 'get my book'). Cũng báo cáo phần mô tả có đính chính và trang Giới thiệu có chữ hay không. Thể loại kênh quyết định việc thiếu nguồn có nghĩa gì: danh mục YouTube nhà sáng tạo chọn ở hơn một nửa số video trong mẫu (Education, Science & Technology, News & Politics: kiến thức; Film & Animation, Entertainment, Comedy, Gaming: kể chuyện; Music: âm nhạc), nếu không thì các từ thể loại cố định trong tiêu đề, mô tả và transcript theo cùng quy tắc đa số, nếu không nữa thì 'chưa rõ'. Danh mục lấy từ các trang video mà mẫu đã tải; khi dùng cùng lúc --no-frames và --no-comments, hoặc --feed-only, các trang đó không được tải và thể loại chỉ lấy từ chữ. --genre hoặc channel.genre ghi đè. Dưới factualNoteShare video trong mẫu có dẫn nguồn, kênh kiến thức nhận một mục Rủi ro thấp luôn hiện thành ghi chú và không bao giờ làm thay đổi kết quả, vì chính sách của YouTube không bắt buộc dẫn nguồn. Kênh kể chuyện và âm nhạc được cho biết là không cần nguồn. Với kênh kiến thức hoặc chưa rõ thể loại, cảnh quay dùng chung cũng cần ghi nguồn, trừ khi một nửa số phần mô tả có dòng ghi nguồn. |
| `explain.human-signals.fp` | A one-off affiliate link on an unlisted shop domain can still count. A channel that cites the same single reference under every video is not counted. | Một link tiếp thị liên kết dùng một lần trên tên miền cửa hàng chưa có trong danh sách vẫn có thể được tính. Một kênh dẫn cùng một tài liệu dưới mọi video không được tính. |
| `explain.human-signals.basis` | Medium. The policy says reviewers may read the About section and descriptions to understand how the creator made the content, and lists explaining what you added as allowed. Nothing says showing a face is required. | Trung bình. Chính sách nói người xét duyệt có thể đọc phần Giới thiệu và mô tả để hiểu nhà sáng tạo làm nội dung thế nào, và liệt kê việc giải thích phần bạn thêm vào là được phép. Không có chỗ nào nói bắt buộc phải lộ mặt. |
| `explain.gate.pitch.title` | Video gate, pitch stage | Video gate, bước ý tưởng |
| `explain.gate.pitch.how` | Reads pitch.yaml. High risk when there is no idea statement, when no competitor link is listed, or when no advantage (new-angle, stronger-content, better-craft, newer-information) is named. Low risk when the title or idea is framed as a list or recap, when the idea is longer than one sentence, the advantage is vague, or the swap test is unanswered. In a draft check (check <folder\|file\|link>, #84) the pitch is built from --idea, --vs and pitch.yaml or draft.yaml; the stage is Not checked when none is given, and a missing idea, competitor list, advantage or swap test is Not checked, never High risk. An unlisted link is also Low risk when its title shares a template with two or more of the channel's newest videos. | Đọc pitch.yaml. Rủi ro cao khi không có câu nêu ý tưởng, khi không liệt kê link video cạnh tranh nào, hoặc khi không nêu điểm hơn (new-angle, stronger-content, better-craft, newer-information). Rủi ro thấp khi tiêu đề hoặc ý tưởng ở dạng danh sách hay tóm tắt, khi ý tưởng dài hơn một câu, điểm hơn mơ hồ, hoặc chưa trả lời phép thử đổi kênh. Trong kiểm tra bản nháp (check <folder\|file\|link>, #84) phần đề xuất được dựng từ --idea, --vs và pitch.yaml hoặc draft.yaml; bước này là Chưa kiểm tra khi không có gì được đưa vào, và thiếu ý tưởng, danh sách đối thủ, điểm hơn hoặc phép thử đổi kênh là Chưa kiểm tra, không bao giờ là Rủi ro cao. Một link video không công khai cũng là Rủi ro thấp khi tiêu đề chung khuôn với từ hai video mới nhất của kênh trở lên. |
| `explain.gate.pitch.fp` | A list format can be original. If it is, reword the pitch around its argument. | Dạng danh sách vẫn có thể độc đáo. Nếu vậy, hãy viết lại đề xuất quanh lập luận của nó. |
| `explain.gate.pitch.basis` | Medium. Official examples: a personal spin on a popular format is allowed; mimicking existing formats until videos feel interchangeable is not. Listing competitors is our method, not YouTube's. | Trung bình. Ví dụ chính thức: cách làm riêng cho một định dạng phổ biến là được phép; bắt chước định dạng sẵn có tới mức các video na ná nhau là không. Liệt kê đối thủ là phương pháp của chúng tôi, không phải của YouTube. |
| `explain.gate.script.title` | Video gate, script stage | Video gate, bước kịch bản |
| `explain.gate.script.how` | Reads script.md and the source table. High risk when there are fewer than script.minSources sourced facts, when fewer than half have links, when every source is an encyclopedia page, when a blockShare of the narration is copied word for word (runs of runWords words) from source quotes, when the narration poses as a professional, or when the script repeats an earlier one. Low risk on figures missing from the source table, sources not read in full, stock phrases and pacing limits. In a draft check the script can be .md, .txt, .docx, .srt or .vtt. With no source table, every link in the script becomes a source row; then the source count is information only, a source problem is Low risk at most, and full-text reading, verbatim copying and figures are Not checked. With no table and no links, sources are Not checked and a note says sources are not required. For an unlisted link the captions are the script and the channel's published transcripts are the earlier scripts. A draft check also compares the outline with the channel's recentVideos newest transcripts (--channel @handle, channel.handle or --previous): each sentence becomes a skeleton of its first skeletonTokens tokens with names, numbers and the script's subject words masked, a shared intro and outro (sentences in the first or last 60 words of at least half the scripts) are removed, scripts with fewer than one sentence per maxWordsPerSentence words (automatic captions without punctuation) are not compared, and the outline share is the longest in-order run of matching skeletons over the draft's skeletons. Low risk when the share reaches review against minVideos or more recent videos; it is never High risk while scored is false. It is also Low risk when the title promises a count ('Top 10') the script's numbered items do not match, or names key words the script never uses; a dramatic promise in the title is passed to the packaging judgment item. Competing videos (the --vs links and pitch.yaml competitor links, else the top competitorCopy.max long videos of at least minSeconds from other channels in the last maxAgeYears years on YouTube's public search page for the title, or search.list and videos.list with a key; the draft's title is sent to YouTube; --no-search or fetch.search: false turns the search off) are read for their transcripts and compared three ways: the share of the draft's words in runs of verbatim.runWords words found word for word in a competitor's transcript, with passages in quotation marks and lines starting with Quote: or > left out while they stay under competitorCopy.maxQuotedShare of the script (above it nothing is left out); masked 5-word sequence similarity; and the outline share. Word for word at warnShare, or reworded or outline at review, is Low risk; word for word at blockShare is High risk only when competitorCopy.scored is on. | Đọc script.md và bảng nguồn. Rủi ro cao khi có ít hơn script.minSources thông tin có nguồn, khi chưa tới một nửa có link, khi mọi nguồn là trang bách khoa toàn thư, khi blockShare lời dẫn chép nguyên văn (đoạn runWords từ) từ trích dẫn nguồn, khi lời dẫn đóng vai chuyên gia, hoặc khi kịch bản lặp lại một kịch bản cũ. Rủi ro thấp khi con số thiếu trong bảng nguồn, nguồn chưa đọc toàn văn, có cụm từ sáo mòn và vượt giới hạn nhịp. Trong kiểm tra bản nháp, kịch bản có thể là .md, .txt, .docx, .srt hoặc .vtt. Không có bảng nguồn thì mỗi link trong kịch bản thành một dòng nguồn; khi đó số nguồn chỉ là thông tin, vấn đề về nguồn tối đa là Rủi ro thấp, còn đọc toàn văn, chép nguyên văn và con số là Chưa kiểm tra. Không có bảng và không có link thì nguồn là Chưa kiểm tra và một ghi chú nói nguồn không bắt buộc. Với link video không công khai, phụ đề là kịch bản và transcript đã đăng của kênh là các kịch bản cũ. Kiểm tra bản nháp cũng so dàn ý với recentVideos transcript mới nhất của kênh (--channel @handle, channel.handle hoặc --previous): mỗi câu thành một bộ khung gồm skeletonTokens token đầu, với tên riêng, con số và từ chủ đề của kịch bản được che, phần mở đầu và kết thúc chung (các câu trong 60 từ đầu hoặc cuối của ít nhất một nửa số kịch bản) bị bỏ, kịch bản có ít hơn một câu trên mỗi maxWordsPerSentence từ (phụ đề tự động không dấu câu) không được so, và tỷ lệ dàn ý là chuỗi khung khớp theo thứ tự dài nhất chia cho số khung của bản nháp. Rủi ro thấp khi tỷ lệ đạt review so với từ minVideos video gần đây trở lên; không bao giờ là Rủi ro cao khi scored là false. Cũng là Rủi ro thấp khi tiêu đề hứa một con số ('Top 10') không khớp với số mục được đánh số trong kịch bản, hoặc nêu từ khóa mà kịch bản không dùng; lời hứa gây chú ý trong tiêu đề được chuyển sang câu hỏi đánh giá về tiêu đề và thumbnail. Video cạnh tranh (các link --vs và link đối thủ trong pitch.yaml, nếu không thì competitorCopy.max video dài nhất, dài ít nhất minSeconds, từ kênh khác trong maxAgeYears năm gần đây trên trang tìm kiếm công khai của YouTube với tiêu đề, hoặc search.list và videos.list khi có API key; tiêu đề bản nháp được gửi tới YouTube; --no-search hoặc fetch.search: false tắt việc tìm) được đọc transcript và so theo ba cách: tỷ lệ từ của bản nháp nằm trong các đoạn verbatim.runWords từ có nguyên văn trong transcript của đối thủ, với các đoạn trong ngoặc kép và dòng bắt đầu bằng Quote: hoặc > được loại ra khi chúng còn dưới competitorCopy.maxQuotedShare kịch bản (vượt mức đó thì không loại gì); độ giống chuỗi 5 từ đã che; và tỷ lệ dàn ý. Nguyên văn ở warnShare, hoặc diễn đạt lại hay dàn ý ở review, là Rủi ro thấp; nguyên văn ở blockShare chỉ là Rủi ro cao khi competitorCopy.scored được bật. |
| `explain.gate.script.fp` | Figures written as words are not matched. Dates below 10 are ignored. | Con số viết bằng chữ không được đối chiếu. Ngày dưới 10 bị bỏ qua. |
| `explain.gate.script.basis` | Strong for verbatim reading (official example: content that exclusively features readings of materials you did not create) and for the expert persona. The source-table checks are our method for showing original research. | Mạnh với việc đọc nguyên văn (ví dụ chính thức: nội dung chỉ gồm việc đọc tài liệu không phải do bạn tạo ra) và với vai chuyên gia. Các kiểm tra bảng nguồn là phương pháp của chúng tôi để cho thấy tìm hiểu riêng. |
| `explain.gate.cut.title` | Video gate, cut stage | Video gate, bước bản dựng |
| `explain.gate.cut.how` | Reads manifest.yaml. High risk when stock or third-party footage that is not transformed (no narration, commentary or substantive editing of your own) reaches blockShare of the running time, when third-party material has no license, when a real person's likeness is generated, when an AI avatar uses a real person's face without recorded permission or without disclosure, or when realistic synthetic content is not disclosed. Low risk when the presenter is an undisclosed digital twin of the creator. Low risk on a stock AI voice, an off-style look, and missing manifest fields. In a draft check the facts come from --voice, --presenter, --footage, --ai-label, draft.yaml, draft: in the config or manifest.yaml; a rule whose fact was not stated is Not checked and its note is shown instead, so --voice cloned with no recorded permission is still High risk. An unlisted link is also Low risk when its thumbnail looks like reviewShare of the channel's newest thumbnails. | Đọc manifest.yaml. Rủi ro cao khi cảnh quay stock hoặc của bên thứ ba chưa được biến đổi (không có lời dẫn, bình luận hay cách dựng đáng kể của riêng bạn) chiếm tới blockShare thời lượng, khi tư liệu bên thứ ba không có giấy phép, khi hình ảnh người thật được tạo bằng AI, khi avatar AI dùng khuôn mặt người thật mà không có ghi nhận cho phép hoặc không khai báo, hoặc khi nội dung tổng hợp trông như thật không được khai báo. Rủi ro thấp khi người dẫn là bản sao số của nhà sáng tạo mà không khai báo. Rủi ro thấp khi dùng giọng AI có sẵn, hình ảnh lệch phong cách, và thiếu trường trong bảng kê. Trong kiểm tra bản nháp, thông tin lấy từ --voice, --presenter, --footage, --ai-label, draft.yaml, draft: trong cấu hình hoặc manifest.yaml; quy tắc nào chưa có thông tin thì là Chưa kiểm tra và ghi chú của nó được hiện thay vào, nên --voice cloned mà không ghi nhận cho phép vẫn là Rủi ro cao. Một link video không công khai cũng là Rủi ro thấp khi thumbnail giống reviewShare số thumbnail mới nhất của kênh. |
| `explain.gate.cut.fp` | The manifest is self-reported. The cut-stage judgment items ask a reviewer to check the frames. | Bảng kê là tự khai. Các câu hỏi đánh giá ở bước bản dựng yêu cầu người duyệt xem các khung hình. |
| `explain.gate.cut.basis` | Strong. Reused content applies even with permission; realistic synthetic content must be disclosed; detection-evasion edits are spam. The reuse percentages are our own thresholds. | Mạnh. Chính sách nội dung dùng lại vẫn áp dụng ngay cả khi được cho phép; nội dung tổng hợp trông như thật phải được khai báo; chỉnh sửa để né phát hiện là spam. Các tỷ lệ dùng lại là ngưỡng của chúng tôi. |
| `explain.ads.title` | Ads on this video (draft check) | Quảng cáo trên video này (kiểm tra bản nháp) |
| `explain.ads.how` | English only; other languages are Not checked. Profanity: strong profanity in the title is Likely limited; moderate profanity in the title, profanity in the first 75 words of the script, or profanity in more than half of the script is May be limited; occasional profanity later is listed only. Topics (the guideline categories, open English word lists): a topic word in the title together with a second hit in the title or the first 150 words is May be limited; two hits in the first 150 words are May be limited unless the channel is factual or the draft has sources (news, documentary or educational context); hits deeper in the script are listed only. | Chỉ tiếng Anh; ngôn ngữ khác là Chưa kiểm tra. Từ tục: từ tục nặng trong tiêu đề là Nhiều khả năng bị hạn chế; từ tục vừa trong tiêu đề, từ tục trong 75 từ đầu của kịch bản, hoặc từ tục ở hơn một nửa kịch bản là Có thể bị hạn chế; thỉnh thoảng có từ tục về sau thì chỉ được liệt kê. Chủ đề (các nhóm trong hướng dẫn, danh sách từ tiếng Anh công khai): một từ chủ đề trong tiêu đề cùng một lần trúng thứ hai trong tiêu đề hoặc 150 từ đầu là Có thể bị hạn chế; hai lần trúng trong 150 từ đầu là Có thể bị hạn chế, trừ khi kênh thuộc thể loại kiến thức hoặc bản nháp có nguồn (ngữ cảnh tin tức, tài liệu hoặc giáo dục); trúng ở sâu trong kịch bản thì chỉ được liệt kê. |
| `explain.ads.fp` | A word list cannot read context: a documentary quote or a medical term can match. YouTube decides ad suitability from context; this is a word and topic check, not a prediction. | Danh sách từ không đọc được ngữ cảnh: một câu trích trong phim tài liệu hay một thuật ngữ y khoa có thể bị trúng. YouTube quyết định mức phù hợp với quảng cáo dựa trên ngữ cảnh; đây là kiểm tra theo từ và chủ đề, không phải dự đoán. |
| `explain.ads.basis` | Medium. The advertiser-friendly content guidelines name the categories and say that profanity in the title or the first seconds weighs more than occasional use later. | Trung bình. Hướng dẫn nội dung phù hợp với nhà quảng cáo nêu các nhóm chủ đề và nói rằng từ tục trong tiêu đề hoặc những giây đầu nặng hơn việc thỉnh thoảng dùng về sau. |
| `calibNote.mass-production` | Flagged demonetized channels clearly more often than matched monetized ones (19 pairs to 4). | Báo lỗi ở kênh bị tắt kiếm tiền nhiều hơn hẳn so với kênh đang kiếm tiền được ghép cặp với nó (19 cặp so với 4). |
| `calibNote.thumbnail-similarity` | Points the right way, but too few channels were flagged to be sure (8 pairs to 2). | Đi đúng hướng, nhưng số kênh báo lỗi còn quá ít để khẳng định (8 cặp so với 2). |
| `calibNote.sensitive-persona` | A hard rule taken from the policy text, not a statistical signal. | Quy tắc cứng lấy từ câu chữ của chính sách, không phải tín hiệu thống kê. |
| `calibNote.title-templating` | Did not tell demonetized and monetized channels apart in the last calibration run. | Trong lần hiệu chỉnh gần nhất, không phân biệt được kênh bị tắt kiếm tiền với kênh đang kiếm tiền. |
| `calibNote.visual-reuse` | Did not tell demonetized and monetized channels apart in the last calibration run. | Trong lần hiệu chỉnh gần nhất, không phân biệt được kênh bị tắt kiếm tiền với kênh đang kiếm tiền. |
| `calibNote.script-repetition` | Did not tell demonetized and monetized channels apart in the last calibration run. | Trong lần hiệu chỉnh gần nhất, không phân biệt được kênh bị tắt kiếm tiền với kênh đang kiếm tiền. |
| `calibNote.viewer-complaints` | Did not tell demonetized and monetized channels apart in the last calibration run. | Trong lần hiệu chỉnh gần nhất, không phân biệt được kênh bị tắt kiếm tiền với kênh đang kiếm tiền. |
| `calibNote.still-frames` | Reported only. Pointed the right way in the last run; not part of any result yet. | Chỉ nêu trong báo cáo. Đi đúng hướng trong lần chạy gần nhất; chưa tính vào kết quả nào. |
| `explain.type` | Type | Loại |
| `explain.policyArea` | Policy area | Mục chính sách |
| `explain.thresholds` | Thresholds | Ngưỡng |
| `explain.fp` | Known false positives | Trường hợp báo nhầm đã biết |
| `explain.basis` | Basis in published policy | Cơ sở trong chính sách đã công bố |
| `explain.kind.measured` | measured | đo bằng code |
| `explain.kind.hardRule` | hard rule | quy tắc cứng |
| `explain.kind.bonus` | measured (bonus; a note on factual channels, never sets the result) | đo bằng code (điểm cộng; là ghi chú với kênh kiến thức, không bao giờ quyết định kết quả) |
| `explain.kind.measuredJudgment` | measured + judgment | đo bằng code + cần người đánh giá |
| `explain.kind.measuredHardJudgment` | measured + hard rule + judgment | đo bằng code + quy tắc cứng + cần người đánh giá |
| `explain.kind.apart` | measured (reported apart, never sets the result) | đo bằng code (báo cáo riêng, không bao giờ quyết định kết quả) |
