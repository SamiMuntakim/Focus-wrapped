// Shared row cleaner. Used by the data loader (music.json.js) and by the
// analysis scripts, so every chart and every number uses identical definitions.

export const PEOPLE = ["Ishika", "Sneegha", "Sami", "Tausif", "Manavpreet"];

const COLUMNS = {
  "Participant ID": "name",
  "Song title and artist": "song",
  "Activity": "activity",
  "Genre": "genre",
  "Lyrics present": "lyrics",
  "Perceived song energy": "energy",
  "Music energy wanted": "wanted",
  "Focus required": "need",
  "Listener-rated fit": "fit",
  "Perceived effect on focus": "focus",
  "Time of the day": "time",
  "Task_Completion_Status": "completion",
  "Task_Difficulty_Experienced": "difficulty",
  "Mood_Before_Listening": "moodBefore",
  "Mood_After_Listening": "moodAfter",
  "Music_Familiarity": "familiarity"
};

export const RATINGS = ["energy", "wanted", "need", "fit", "focus"];

const isRating = (v) => Number.isInteger(v) && v >= 1 && v <= 5;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// Split "Title - Artist" (separators vary: " - ", " – ", " — ").
function splitSong(s) {
  const m = s.match(/^(.*?)\s+[-–—]\s+(.*)$/);
  return m ? { title: m[1].trim(), artist: m[2].trim() } : { title: s, artist: "" };
}

export function cleanRows(raw) {
  const out = [];
  raw.forEach((r, i) => {
    const d = { id: i };
    for (const [from, to] of Object.entries(COLUMNS)) {
      const v = r[from];
      d[to] = v == null ? "" : String(v).trim();
    }
    for (const k of RATINGS) d[k] = d[k] === "" ? NaN : +d[k];
    if (!RATINGS.every((k) => isRating(d[k]))) return; // drop invalid ratings
    Object.assign(d, splitSong(d.song));
    d.mismatch = clamp(d.energy - d.wanted, -3, 3); // + = more intense than wanted
    d.task = d.need <= 2 ? "Easy" : d.need >= 4 ? "Hard" : "Medium";
    d.load = d.need + d.energy; // total stimulation, 2–10
    d.exercise = d.activity === "Exercising";
    out.push(d);
  });
  return out;
}
