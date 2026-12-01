// Ported from the group's Vite dashboard (ishikaghosh04/CPSC-482-Final-Project--Data-Viz).
import { tsvParse } from "d3-dsv";

const text = (value) => String(value ?? "").trim();

const familiarLabels = new Set([
  "very familiar",
  "extremely familiar",
]);

const lessFamiliarLabels = new Set([
  "first time listening",
  "heard once or twice",
  "slightly familiar",
  "somewhat familiar",
]);

function rating(value) {
  const number = Number(text(value));
  return Number.isInteger(number) && number >= 1 && number <= 5
    ? number
    : null;
}

function getFamiliarityGroup(familiarity) {
  if (familiarLabels.has(familiarity)) return "Familiar favourites";
  if (lessFamiliarLabels.has(familiarity)) return "Less familiar songs";
  return null;
}

function getDemand(need) {
  if (need === null) return null;
  if (need <= 2) return "Low";
  if (need >= 4) return "High";
  return "Medium";
}

// Takes the raw TSV text (the Vite version imported it with ?raw).
export const parseRows = (source) => tsvParse(source.replace(/^﻿/, ""))
  .map((record) => {
    const energy = rating(record["Perceived song energy"]);
    const wanted = rating(record["Music energy wanted"]);
    const need = rating(record["Focus required"]);
    const lyrics = text(record["Lyrics present"]).toLowerCase();
    const familiarity = text(record["Music_Familiarity"]).toLowerCase() || null;

    return {
      person: text(record["Participant ID"]),
      song: text(record["Song title and artist"]) || "Untitled session",
      activity: text(record.Activity),
      genre: text(record.Genre),
      lyrics: lyrics === "yes" ? "Yes" : lyrics === "no" ? "No" : null,
      energy,
      wanted,
      need,
      focus: rating(record["Perceived effect on focus"]),
      gap: energy === null || wanted === null ? null : energy - wanted,
      demand: getDemand(need),
      completion: text(record["Task_Completion_Status"]) || null,
      difficulty: text(record["Task_Difficulty_Experienced"]) || null,
      familiarity,
      familiarityGroup: getFamiliarityGroup(familiarity),
      moodBefore: text(record["Mood_Before_Listening"]) || null,
      moodAfter: text(record["Mood_After_Listening"]) || null,
    };
  })
  .filter((row) => row.person && row.activity);