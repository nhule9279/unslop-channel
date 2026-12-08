/**
 * Channel snapshots the browser parity tests compare with Node.
 * Golden cut cases are the video gate, which this extension does not run.
 */
import assert from "node:assert";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { ChannelSnapshot } from "../dist/types.js";

export function paritySnapshots(): { label: string; snapshot: ChannelSnapshot }[] {
  const snapshots: { label: string; snapshot: ChannelSnapshot }[] = [];
  const walk = (dir: string): void => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(path);
        continue;
      }
      if (!entry.name.endsWith(".json")) continue;
      const parsed = JSON.parse(readFileSync(path, "utf-8")) as {
        kind?: string;
        snapshot?: ChannelSnapshot;
      } & ChannelSnapshot;
      if (parsed.kind === "cut") continue;
      if (parsed.kind === "channel") {
        assert.ok(parsed.snapshot, `${path} is a channel case without a snapshot`);
        snapshots.push({ label: path, snapshot: parsed.snapshot });
      } else if (parsed.channel && parsed.videos) {
        snapshots.push({ label: path, snapshot: parsed });
      }
    }
  };
  walk("golden");
  walk("examples/channels");
  return snapshots;
}
