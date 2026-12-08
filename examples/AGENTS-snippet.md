# Snippet for your production repo

Paste this into the `AGENTS.md` or `CLAUDE.md` of the repo where you make videos, so your agent runs the gate without being asked.

```markdown
## Originality gate

Each video has a draft folder under `drafts/<video-name>/`.

- When a pitch is drafted, run `npx -y @udify-hq/unslop-channel check pitch drafts/<video-name>` before writing any script.
- When a script is finished, run `npx -y @udify-hq/unslop-channel check script drafts/<video-name> --previous scripts/` before recording or generating voice.
- When the first cut exists, run `npx -y @udify-hq/unslop-channel check cut drafts/<video-name>` before the full render or upload.

On "Needs fixing" with any "High risk" finding, fix and re-run before moving on. With "Low risk" findings only, show me the list and let me decide the order; they still need fixing.
The judgment items in each video gate report are answered by a reviewer that did not make the draft, never by the session that made it.
I approve every stage myself. "No flags" from the gate is not my approval.
```
