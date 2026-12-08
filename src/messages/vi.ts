import type { Catalog } from "../i18n.ts";

/**
 * Vietnamese. Glossary, agreed with the maintainer on 2026-12-08 (#107):
 * No flags = Chưa thấy lỗi, Needs fixing = Cần sửa, Not enough data = Chưa đủ dữ liệu,
 * High risk = Rủi ro cao, Low risk = Rủi ro thấp.
 * YouTube's own policy names keep the English term in brackets the first time they appear.
 * The full catalog lands in step 3 of the plan; until then a missing entry falls back to English.
 */
export const vi: Partial<Catalog> = {
  "verdict.noFlags": "Chưa thấy lỗi",
  "verdict.needsFixing": "Cần sửa",
  "verdict.notEnoughData": "Chưa đủ dữ liệu",
  "severity.high": "Rủi ro cao",
  "severity.low": "Rủi ro thấp",
};
