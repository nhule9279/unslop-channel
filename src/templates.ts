/** Starter files written by "unslop-channel init". */
export const TEMPLATES: Record<string, string> = {
  "unslop.config.yaml": `# Channel settings for unslop-channel. Everything here is optional.
# Run "unslop-channel explain" to see every threshold and its default.
channel:
  name: ""
  niche: ""
  # true only when a real, credentialed person presents the videos
  hostIsCredentialedHuman: false

script:
  # Label that introduces spoken text, as in "**Narration:**". Common labels in other languages
  # (Lời đọc, Narración, Voix off, ...) are recognised too. A list also works: [Narration, Host]
  narrationLabel: Narration
  wpm: 150
  # wordRange: [1200, 1800]
  # maxSectionSeconds: 90

# Phrases this channel never wants in a script, on top of the built-in list
bannedPhrases: []
`,
  "pitch.yaml": `# Stage 1: is the topic worth making? Fill this in before writing a script.
workingTitle: ""
# The video's question or point of view, in one sentence
idea: ""
# The 1-3 closest existing videos (search 3-5 keyword variants, last two years)
competitors:
  - url: ""
    title: ""
    note: ""
advantage:
  # new-angle | stronger-content | better-craft | newer-information
  type: ""
  statement: ""
# What would make a viewer notice if this video ran on another channel?
swapTest: ""
`,
  "script.md": `# Working title

## Opening

**Narration:**
Write the spoken text here.

**On screen:** optional notes, ignored by the gate

## Section two

**Narration:**
...
`,
  "sources.csv": `claim,source,url,tier,status,quote
"The fact as the script will state it","Author, publication, year","https://","A","full-text","The original wording from the source"
`,
  "manifest.yaml": `# Stage 3: fill this in when the first cut exists, before the full render or upload.
voice:
  # human | directed-ai | stock-ai | cloned-real-person (then add permission: "...")
  kind: ""
  name: ""
look:
  followsChannelStyle: true
# Who presents on screen: human | ai-avatar | none
presenter:
  kind: none
  # For an AI avatar, whose face it is: none (invented) | self (your own digital twin) | real-person (then add permission: "...")
  likenessOf: none
# Where the running time comes from
segments:
  - label: ""
    # original | ai-generated | stock | third-party
    source: original
    seconds: 0
    # For stock and third-party footage: true when it carries your own narration, commentary or substantive editing
    transformed: false
    # A real license or permission. "No copyright intended" or a credit line is not one.
    license: ""
# Real people shown other than the presenter: none | licensed-archival | generated
realPersonLikeness: none
# true when generated footage could be mistaken for real people, places or events
realisticSyntheticContent: false
aiDisclosureEnabled: false
# Dated sign-offs by the channel owner
approvals:
  - stage: script
    by: ""
    date: ""
`,
};
