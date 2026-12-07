// Builds the two fictional example channels in examples/channels/.
// Both channels, their videos and their transcripts are invented for testing.
import { writeFileSync } from "node:fs";

// Invented thumbnail hashes (64 bits as 16 hex characters). The templated channel reuses one
// thumbnail with a detail changed, so its hashes differ from a base in one bit each. The
// original channel has a different picture per video, so its hashes are unrelated.
const flipBit = (hex, bit) => (BigInt(`0x${hex}`) ^ (1n << BigInt(bit))).toString(16).padStart(16, "0");
const templatedThumb = (i) => flipBit("c3a51e7887e15ac3", (i * 11) % 64);
const originalThumbs = ["0f0f0f0f0f0f0f0f", "00ff00ff00ff00ff", "3333cccc3333cccc", "5555aaaa5555aaaa", "0000ffffffff0000", "f0f00f0ff0f00f0f", "ff0000ffff0000ff", "aa55aa5555aa55aa"];

const planets = ["Mars", "Venus", "Jupiter", "Saturn", "Mercury", "Neptune", "Uranus", "Pluto", "Titan", "Europa", "Ceres", "Io"];
const facts = [10, 7, 10, 12, 10, 9, 10, 15, 10, 8, 10, 11];
const boiler = "Subscribe for more amazing space facts!\nLike and share this video.\nFollow us for daily uploads.\n#space #facts #universe";
const templated = {
  channel: { id: "UCfictionalTemplated000000", title: "Cosmic Countdown (fictional example)", about: "" },
  source: "file",
  videos: planets.map((p, i) => ({
    id: `tmpl${String(i).padStart(7, "0")}`,
    title: `Top ${facts[i]} Facts About ${p} That Will Blow Your Mind`,
    // four uploads a few minutes apart, on three days
    publishedAt: new Date(Date.UTC(2026, 8, 1 + Math.floor(i / 4), 9, (i % 4) * 4)).toISOString(),
    durationSeconds: 482 + (i % 3),
    description: boiler,
    thumbnailHash: templatedThumb(i),
    transcript: `Welcome back to the channel. Today we are counting down the top ${facts[i]} facts about ${p} that will blow your mind. Number one. ${p} is one of the most fascinating objects in our solar system, and scientists have studied it for hundreds of years. Number two. A day on ${p} is very different from a day on Earth, which surprises most people. Number three. The temperature on ${p} can reach extremes that no human could survive without protection. Number four. Many missions have been sent to study ${p}, and each one has revealed something new. Number five. ${p} still holds mysteries that researchers hope to solve in the coming ${facts[i]} years. If you enjoyed these facts about ${p}, smash the like button and subscribe for more.`,
  })),
};

const src = (n) => `Sources:\nhttps://journal.example/tidepool/${n}\nhttps://archive.example/marine/${n}`;
const original = {
  channel: {
    id: "UCfictionalOriginal0000000",
    title: "Tidepool Atlas (fictional example)",
    about: "Tidepool Atlas is written and animated by a two-person team. Every episode starts from one question about the sea, and the sources we read are listed under each video. Corrections are pinned in the comments.",
  },
  source: "file",
  videos: [
    ["Why Do Eels Cross an Ocean to Breed?", "For centuries nobody had seen a wild eel spawn. Fishermen found adults in rivers and tiny glass eels at the coast, but never an egg. This episode follows the search across two thousand nautical miles of open water, the tagging experiments that finally tracked the adults, and the uncomfortable gap that remains: the journey has been traced, the destination inferred, and the moment itself is still unwitnessed."],
    ["The Lighthouse Keeper Who Mapped a Reef by Hand", "She kept a log every low tide for nineteen years. Each page lists which pools held water, which rocks were bare, and where the kelp line stood. When surveyors arrived with sonar, her notebooks matched their chart to within a boat length. We read the notebooks in the county archive and rebuilt her method with string, a clock and a tide table."],
    ["Why Is the Sea Salty but Rivers Are Not?", "Rain is nearly pure, rivers taste fresh, and yet they feed an ocean that stings your eyes. The answer is patience. Rivers carry a pinch of dissolved rock, the sun lifts only water back out, and the pinch stays behind. Run that loop for long enough and the pinch becomes brine. We test it with a kettle, a tray and a kitchen scale."],
    ["How a Tide Pool Survives Being Abandoned Twice a Day", "Twice a day the ocean leaves and the pool is on its own. It heats in the sun, loses oxygen at night, and turns saltier as it evaporates. The animals that live there are not the toughest in the sea. They are the ones with a plan for each hour: clamp shut, hide under weed, or simply wait. We filmed one pool for a full cycle."],
    ["Why Do Octopuses Have Three Hearts?", "Two hearts push blood through the gills and one sends it to the body, and the body heart stops when the animal swims. That single fact explains why an octopus prefers to crawl. Copper based blood carries oxygen well in the cold but moves slowly, so the plumbing needs extra pumps. We walk through the circuit with a garden hose model."],
    ["What Sailors Got Wrong About the Doldrums", "Old logbooks describe a belt of dead air where ships sat for weeks. The belt is real, but it moves with the seasons and it is full of storms, not silence. We compare a captain's diary with modern buoy records from the same waters and find that his worst week of calm included three squalls he did not think worth writing down."],
    ["Why Are Deep Sea Fish So Often Red?", "Red light is the first colour water swallows. A few hundred metres down there is none left, so a red fish reflects nothing and vanishes. It is camouflage by subtraction. The trick fails the moment a predator brings its own red lamp, and one family of dragonfish did exactly that. We show the effect in a pool with coloured gels."],
    ["The Year a Harbour Froze and What the Fishermen Did", "A harbour that never froze was locked solid for six weeks. The fleet could not sail, so the crews cut channels by hand and hauled boats over the ice on sledges built from spare masts. Newspaper reports disagree on how thick the ice was. We measured the only surviving photograph against the pier, which still stands, to settle it."],
  ].map(([title, transcript], i) => ({
    id: `orig${String(i).padStart(7, "0")}`,
    title,
    publishedAt: new Date(Date.UTC(2026, 7, 3 + i * 9, 15, 0)).toISOString(),
    durationSeconds: 500 + i * 7,
    description: `${title}\n\nOne question about the sea, answered with the sources we could read in full.\n\n${src(i + 1)}`,
    thumbnailHash: originalThumbs[i],
    transcript,
  })),
};

writeFileSync(new URL("../examples/channels/templated-channel.json", import.meta.url), JSON.stringify(templated, null, 2) + "\n");
writeFileSync(new URL("../examples/channels/original-channel.json", import.meta.url), JSON.stringify(original, null, 2) + "\n");
