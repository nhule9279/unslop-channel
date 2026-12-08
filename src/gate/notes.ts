import type { DraftNote } from "../types.ts";
import { translator, type Lang } from "../i18n.ts";

/**
 * What a draft check cannot determine, and what applies if it is true. Fixed wording:
 * a note never changes the verdict and never counts as a fix. Each is hidden once the
 * user has declared the fact (flag, draft.yaml, manifest or the channel config).
 */
export const NOTE_TEXT = {
  voice: "If the voice is an AI clone of a real person, you need that person's permission, and YouTube's altered or synthetic content label must be on.",
  presenter: "If an AI avatar shows a real person's face, you need that person's permission and the label.",
  footage: "If you use outside footage, keep its license, and add your own narration, commentary or editing to it.",
  sources: "No sources were found in the script. Sources are not required. For videos about real events, science or history, they are the easiest evidence of your own research.",
  disclosure: "If the video shows realistic people, places or events that did not happen, turn on the altered or synthetic content label.",
} as const;

export interface NoteFacts {
  voice: boolean;
  presenter: boolean;
  footage: boolean;
  disclosure: boolean;
  /** True when the script has no links and no source table. */
  noSources: boolean;
  /** Figures and dates in the narration, counted with figuresIn. */
  figures: number;
}

export function draftNotes(known: NoteFacts, lang: Lang = "en"): DraftNote[] {
  const { t } = translator(lang);
  const notes: DraftNote[] = [];
  if (!known.voice) notes.push({ id: "note.voice", text: t("note.voice") });
  if (!known.presenter) notes.push({ id: "note.presenter", text: t("note.presenter") });
  if (!known.footage) notes.push({ id: "note.footage", text: t("note.footage") });
  if (known.noSources) notes.push({ id: "note.sources", text: known.figures >= 5 ? `${t("note.sources")} ${t("note.sourcesFigures", { n: known.figures })}` : t("note.sources") });
  if (!known.disclosure) notes.push({ id: "note.disclosure", text: t("note.disclosure") });
  return notes;
}
