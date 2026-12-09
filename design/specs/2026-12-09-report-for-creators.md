# Report for creators: answer first, one status column, plain names

Issue: #148.

Status: the proposal behind this spec was approved by the maintainer on 2026-12-09 in the project chat (Vietnamese proposal document "Đề xuất: báo cáo Unslop dễ hiểu cho creator"). This spec writes it down for the code.

PRD: changes R7 (report redesign) and R6 (browser extension, "shows the same report as the CLI ... every rule with its calibration label"). Uses R8 (report language) as it is. No threshold, signal or calibration change, so no calibration gate.

## Why

A creator opening the panel or the HTML report today reads two columns of technical labels at once: a result (No flags, Low risk, Info, Not measured) and a calibration label (Backed by calibration, Early signal, Policy rule, Not calibrated yet, Being calibrated). Rule names are our terms ("Title templating", "Script repetition"). Rows that could not be measured explain themselves with CLI flags such as `--transcripts`, which an extension user cannot run. The useful part, what to do next, sits below the rule list.

## Rules that do not change

- How each rule is measured, its thresholds, its caps, its calibration label and the overall result. The same snapshot gives the same `level`, `severity`, `counts` and `overall` as before. A test proves it (test 1).
- Markdown and JSON keep their columns and fields, including the calibration label. Agents and the CLI read them.
- Terminal output keeps its wording, except the rule names (see 4).
- No score, no prediction of monetization, no promise words in any language.
- English stays the default; Vietnamese follows R8.

## What changes

Surfaces: the extension side panel (`extension/panel-view.ts`, `panel.html`), the HTML channel report (`src/report-html.ts`, full page and the MCP fragment) and the message catalogs (`src/messages/en.ts`, `vi.ts`). The draft report is out of scope.

### 1. Order of the page

1. **The answer.** The overall result as today (No flags, Needs fixing, Not enough data) with one plain sentence under it, and "Checked N of M checks". Clicking the count scrolls to the rows that were not checked.
2. **What to do.** Up to three cards, as `topFixes` today, high risk first. Each card: what we saw (with the video thumbnails and links already in the evidence), why it matters (one sentence and the policy link already on the rule), and one concrete step (the existing `fix` text).
3. **Every check.** The full table of every rule, **shown open, never collapsed**, directly under "What to do". Three columns: Check, Status, What we saw. In the narrow side panel each row stacks: name and status on one line, what we saw under them across the full width. Rows ordered High risk, Low risk, Info, No flags, then Not checked.
4. **Since your last check** (panel only, see 6).

In the HTML full page, the table moves up to sit right after the fixes, before the share card. The "what was read" strip and the limits stay where they are.

### 2. One status column

Each row shows one chip: the existing label, a middle dot, and a short action. Colour and icon as today's chip classes.

| `level` | Today (en / vi) | New chip (en) | New chip (vi) |
|---|---|---|---|
| `fail` | High risk / Rủi ro cao | 🛑 High risk · Fix first | 🛑 Rủi ro cao · Sửa trước |
| `review` | Low risk / Rủi ro thấp | ⚠️ Low risk · Worth fixing | ⚠️ Rủi ro thấp · Nên sửa |
| `info` | Info / Thông tin | ℹ️ Info · Good to know | ℹ️ Thông tin · Để bạn biết |
| `pass` | No flags / Chưa thấy lỗi | ✅ No flags · Looks fine | ✅ Không có cờ · Ổn |
| `skipped` | Not measured / Chưa đo | ⏸ Not checked · Try again | ⏸ Chưa kiểm được · Thử lại |

"Low risk · Worth fixing" keeps the R7 rule that low risk still needs fixing: the row stays in the fix list and under "Needs fixing". The overall headline keeps its own words (No flags, Needs fixing, Not enough data); only per-rule chips change.

### 3. No calibration label in creator views

The panel and the HTML report no longer print the calibration label next to a rule or in the table. The trust it carried already shows in the status, because only calibrated code rules can be High risk. Instead:

| Calibration | Row is `review` | Row is `info` or `pass` | Row is `skipped` |
|---|---|---|---|
| `backed`, `policy-rule` | nothing added | nothing added | nothing added |
| `early`, `not-yet` | adds "This check is new and may be wrong." / "Mục này còn mới, có thể báo nhầm." | nothing added | nothing added |
| `being-calibrated` | adds "Still in testing, not counted." / "Đang thử nghiệm, chưa tính vào kết quả." | adds it on `info`, nothing on `pass` | nothing added |

The sentence goes at the end of "What we saw" and on the matching fix card. The HTML full page ends with a small link "How does Unslop check?" / "Unslop kiểm thế nào?" to the README section on calibration, for readers who want the detail.

### 4. Rule names in creators' words

One name per rule in every output (panel, HTML, Markdown, terminal, JSON `title`). Signal ids do not change.

| Id key | Today (en) | New (en) | Today (vi) | New (vi) |
|---|---|---|---|---|
| `titles` | Title templating | Same title pattern | Tiêu đề theo khuôn | Tiêu đề lặp khuôn |
| `thumbs` | Look-alike thumbnails | (unchanged) | Thumbnail na ná nhau | Ảnh bìa na ná nhau |
| `footage` | Reused footage | Same shots reused | Cảnh quay dùng lại | Dùng lại cảnh quay |
| `stills` | Still frames | Mostly still images | Hình tĩnh | Video toàn ảnh tĩnh |
| `scripts` | Script repetition | Same script, new topic | Kịch bản lặp lại | (unchanged) |
| `production` | Mass-production patterns | Mass-produced uploads | Dấu hiệu sản xuất hàng loạt | Đăng hàng loạt |
| `persona` | Expert persona on sensitive topics | Expert claims on sensitive topics | Đóng vai chuyên gia về chủ đề nhạy cảm | Đóng vai chuyên gia ở chủ đề nhạy cảm |
| `comments` | Viewer complaints | Viewers complain | Người xem phàn nàn | Khán giả phàn nàn |
| `human` | Signs of real human work | (unchanged) | Dấu hiệu có người thật làm | Dấu hiệu có người làm thật |

The same names replace the matching `explain.<id>.title` keys used by `explain`, in both catalogs. The English name for `persona` says "claims" because the check flags a claim of expertise, not proof that it is false. The name change reaches Markdown and JSON `title` strings too. It is a display string, as in #107; scripts that match titles are told in the release notes.

### 5. Not checked: a plain reason and a way to try again

A `skipped` row says why in plain words, never a CLI flag, in the panel and the HTML report. Examples:

- No transcripts: "Couldn't read the captions. YouTube may be limiting reads; try again in about an hour." / "Chưa đọc được phụ đề. YouTube có thể đang tạm giới hạn; hãy thử lại sau khoảng 1 giờ."
- No preview frames: "Couldn't load the video frames." / "Chưa tải được khung hình video."
- Too few videos: "The channel has fewer than 5 videos." / "Kênh có ít hơn 5 video."

In the panel each such row has a **Check again** button that runs the check again (pages already read come from the cache, so only the missing parts are fetched). The static HTML report has no button; it shows the reason only. The CLI hint (`--transcripts`, `--deep`) stays in Markdown and terminal output, where it can be used.

Each check that returns `skipped` sets a new optional field `skipReason` on its signal, in `src/checks/` at the point where it skips: `"few-videos" | "no-transcripts" | "short-transcripts" | "no-frames" | "no-thumbnails" | "no-comments" | "comments-off"` (amended in the code pull request: one code per real skip path; a blocked read already shows in the partial banner). The panel and HTML pick the sentence from that code; nothing parses the `summary` string. A skipped signal without `skipReason` falls back to its `summary` with any `--flag` hint left out. The field is additive in JSON and absent on signals that were measured.

### 6. Since your last check (panel)

When the panel's stored last report is for the same channel, the answer block adds one line: "Since your last check on {date}: {fixed} fixed, {open} still open, {new} new." Counted on rule ids that fired (`review` or `fail`) in each report. No line when there is no earlier report or it is for another channel. Nothing new is stored: the panel already keeps the last report.

## Message catalog

New keys in `en.ts` and `vi.ts`, both translated in the same pull request:

| Key | en | vi |
|---|---|---|
| `chip.fail` | High risk · Fix first | Rủi ro cao · Sửa trước |
| `chip.review` | Low risk · Worth fixing | Rủi ro thấp · Nên sửa |
| `chip.info` | Info · Good to know | Thông tin · Để bạn biết |
| `chip.pass` | No flags · Looks fine | Không có cờ · Ổn |
| `chip.skipped` | Not checked · Try again | Chưa kiểm được · Thử lại |
| `trust.new` | This check is new and may be wrong. | Mục này còn mới, có thể báo nhầm. |
| `trust.testing` | Still in testing, not counted. | Đang thử nghiệm, chưa tính vào kết quả. |
| `skip.<code>` | the reasons in 5 | |
| `panel.checkAgain` | Check again | Kiểm lại |
| `panel.sinceLast` | Since your last check on {date}: {fixed} fixed, {open} still open, {new} new. | Từ lần kiểm trước ({date}): {fixed} đã sửa, {open} còn mở, {new} mới. |
| `html.howWeCheck` | How does Unslop check? | Unslop kiểm thế nào? |
| `report.col.check`, `report.col.status`, `report.col.saw` | Check, Status, What we saw | Mục kiểm, Trạng thái, Thấy gì |

The nine `*.title` keys change as in 4. `calib.*` and `report.col.calibration` stay for Markdown.

## Tests

1. Same result: for every golden case, `level`, `severity`, `counts` and `overall` are equal before and after (snapshot of those fields only).
2. Panel and HTML contain no calibration label text (`calib.*` values) in either language; Markdown still does.
3. Chip text per level in en and vi.
4. Trust sentence: shown for a `review` row from an `early` or `not-yet` rule, absent for `policy-rule` and `backed`, "still in testing" on a `being-calibrated` row that is `review` or `info`, not on `pass`.
5. The every-check table is in the page with no `<details>` around it and comes after the fixes.
6. A skipped row in the panel and HTML has a plain reason and no `--` flag; Markdown keeps the flag.
7. Panel: Check again button on skipped rows only; clicking it starts a new run (stand-in runner).
8. Since-last line: same channel gives the counts; other channel or no stored report gives no line. Fictional reports only.
9. vi catalog has every new key (existing catalog parity test).
10. No chip, trust sentence or skip reason in either catalog contains a promise word ("safe", "guaranteed", "will be monetized", "an toàn", "chắc chắn", "đảm bảo").
11. `skipReason`: every skip path in `src/checks/` sets it (one fictional fixture per path), measured signals have no such field, and the JSON of every golden case is unchanged apart from added `skipReason` keys.

## Docs

The code pull request updates README, README.vi, docs/PRD.md (R6 and R7 say the panel shows every rule with its calibration label; they will say Markdown and JSON carry it and the creator views show the trust sentence instead) and ROADMAP.md, then the Notion PRD and Roadmap.

## False positives this must not produce

None: no rule changes. The risk is wording that makes a finding look safer than it is. "Worth fixing" keeps low risk in the fix list, and the trust sentence appears only on rules that are not backed.

## Out of scope

The draft report; a per-rule re-run (Check again runs the whole check); a "since last check" line in the HTML report from the CLI; store listings.

## Mockup

[design/mockups/2026-12-09-report-for-creators.html](../mockups/2026-12-09-report-for-creators.html): the side panel for a flagged and a clean fictional channel, in Vietnamese and English.
