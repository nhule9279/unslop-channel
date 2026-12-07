import { spawn } from "node:child_process";
import { accessSync, constants } from "node:fs";
import { tmpdir } from "node:os";
import { resolve } from "node:path";

/** A terminal run with no --format and no --out gets the HTML report, written here and opened. Pipes and agents keep Markdown on stdout. */
export function autoHtml(values: { format?: string; out?: string }, stdoutIsTTY: boolean | undefined): boolean {
  return !!stdoutIsTTY && values.format === undefined && values.out === undefined;
}

/** unslop-<channel>-<YYYY-MM-DD>.html in the current folder, or the temp folder when this one is not writable. */
/** Today's date on this machine, as the report file name and the share card print it. */
export function localDate(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function reportPath(title: string, dir = process.cwd(), date = localDate()): string {
  const slug = title.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "channel";
  let base = dir;
  try {
    accessSync(dir, constants.W_OK);
  } catch {
    base = tmpdir();
  }
  return resolve(base, `unslop-${slug}-${date}.html`);
}


/** Opens a file in the default browser. Never fails the run: when it cannot, it says where the file is. */
export function openFile(file: string): void {
  const [cmd, args] = process.platform === "darwin" ? ["open", [file]] : process.platform === "win32" ? ["cmd", ["/c", "start", "", file]] : ["xdg-open", [file]];
  try {
    const child = spawn(cmd, args as string[], { stdio: "ignore", detached: true });
    child.on("error", () => process.stderr.write(`Open ${file} in your browser to see the report.\n`));
    child.unref();
  } catch {
    process.stderr.write(`Open ${file} in your browser to see the report.\n`);
  }
}
