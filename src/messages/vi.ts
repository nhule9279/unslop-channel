import type { Catalog } from "../i18n.ts";

/**
 * Vietnamese. Glossary, agreed with the maintainer on 2026-12-08:
 * No flags = Chưa thấy lỗi, Fix first = Cần sửa, Stop = Dừng lại.
 * YouTube's own policy names keep the English term in brackets the first time they appear.
 * The full catalog lands in step 3 of the plan; until then a missing entry falls back to English.
 */
export const vi: Partial<Catalog> = {
  "verdict.noFlags": "Chưa thấy lỗi",
  "verdict.fixFirst": "Cần sửa",
  "verdict.stop": "Dừng lại",
};

