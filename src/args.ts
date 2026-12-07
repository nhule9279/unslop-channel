/** Looks like a channel: @handle, a channel id, or a YouTube link. */
export const looksLikeChannel = (v: string) => /^@[\w.-]+$/.test(v) || /^UC[\w-]{22}$/.test(v) || /^(https?:\/\/)?(www\.|m\.)?(youtube\.com|youtu\.be)\//i.test(v);

/**
 * `--channel` is both the old flag that forces a channel check and, with a channel after it, the
 * channel a local draft is compared with. Only a value that looks like a channel is taken as one;
 * `check --channel script.md` still forces a channel check on script.md.
 */
export function splitChannelFlag(argv: string[]): string[] {
  return argv.map((a, i) => (a === "--channel" && !(i + 1 < argv.length && looksLikeChannel(argv[i + 1]!)) ? "--channel-check" : a));
}
