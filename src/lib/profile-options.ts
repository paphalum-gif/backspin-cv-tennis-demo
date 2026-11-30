export const GENDERS = ["Female", "Male", "LGBTQIA+", "Prefer not to say"] as const;

export const OCCUPATIONS = [
  "Student (School)",
  "Student (University)",
  "Private Company Employee",
  "Government / State Enterprise Employee",
  "Business Owner",
  "Freelancer",
] as const;

export const EXPERIENCE: { label: string; years: number }[] = [
  { label: "< 1 year", years: 0.5 },
  { label: "1–3 years", years: 2 },
  { label: "3–5 years", years: 4 },
  { label: "> 5 years", years: 6 },
];

export function experienceLabel(years: number | null | undefined) {
  if (years == null) return EXPERIENCE[0].label;
  return EXPERIENCE.find((e) => e.years === Number(years))?.label ?? EXPERIENCE[0].label;
}

export function experienceYears(label: string) {
  return EXPERIENCE.find((e) => e.label === label)?.years ?? null;
}

// Keys match the legacy app so existing skill_profile JSON stays readable.
export const SKILLS: { key: string; options: string[]; default: string }[] = [
  {
    key: "Rally",
    options: ["Rally 5–10 shots", "Rally 10–20 shots", "Rally consistently with control", "Rally with pace and accuracy"],
    default: "Rally 10–20 shots",
  },
  {
    key: "Serve",
    options: ["Can serve in", "Good control", "Good pace and placement", "Can vary serves effectively"],
    default: "Good control",
  },
  {
    key: "Net",
    options: ["Rarely play at the net", "Comfortable with volleys", "Confident at the net", "Strong net player"],
    default: "Comfortable with volleys",
  },
  {
    key: "Match Experience",
    options: [
      "Mostly recreational (Fun & Exercise)",
      "Some Amateur Tournaments",
      "Regular tournament player",
      "Strong tournament player",
    ],
    default: "Some Amateur Tournaments",
  },
  {
    key: "Unforced Errors",
    options: [
      "Often make unforced errors",
      "Can keep the rally going",
      "Stay consistent even under pressure",
      "Rarely make unforced errors",
    ],
    default: "Can keep the rally going",
  },
];

/** Self-assessed playing levels on the Playing Level page ("I don't know" is stored as no level). */
export const SELF_LEVELS = [2.5, 3.0, 3.5, 4.0, 4.5, 5.0, 5.5];

/** Level methods the profile flow may recalculate; ADMIN and TOURNAMENT_RESULT are never overwritten. */
export const RECALCULATED_METHODS = [null, "SKILL_QUESTIONNAIRE", "SELF"] as const;

/**
 * Final level from the Playing Level page:
 * - knows their level and attached evidence: trust their level (SELF)
 * - otherwise ("I don't know", or no evidence): the suggested level from the skill answers
 */
export function resolveLevel(selfLevel: number | null, hasEvidence: boolean, suggested: number) {
  return selfLevel !== null && hasEvidence
    ? { level: selfLevel, method: "SELF" as const }
    : { level: suggested, method: "SKILL_QUESTIONNAIRE" as const };
}

/** Score of each skill answer, by its position in `options` (lowest to highest). */
export const SKILL_SCORES = [3.0, 3.5, 4.0, 4.5];

/**
 * Suggested level from the five skill answers: average the scores, then round
 * to the nearest half step, halfway rounding up (e.g. 3.6 -> 3.5, 3.75 -> 4.0, 3.8 -> 4.0).
 */
export function suggestedLevel(skill: Record<string, string>) {
  const scores = SKILLS.map((x) => SKILL_SCORES[Math.max(0, x.options.indexOf(skill[x.key] ?? x.default))] ?? SKILL_SCORES[0]);
  const avg = scores.reduce((a, b) => a + b, 0) / scores.length;
  // Trim float noise first (e.g. 7.499999 -> 7.5) so halfway values round up.
  return Math.round(Math.round(avg * 2 * 1000) / 1000) / 2;
}

/** Categories a player can pick when adding a championship title. Format and level feed the eligibility check. */
export type ChampionCategory = { name: string; format: "SINGLES" | "DOUBLES"; level: number };

const TITLE_LEVELS = [2.5, 3.0, 3.5, 4.0, 4.5, 5.0];
const category = (prefix: string, format: ChampionCategory["format"]) =>
  TITLE_LEVELS.map((level) => ({ name: `${prefix} ${level.toFixed(1)}`, format, level }));

export const CHAMPION_CATEGORIES: { group: ChampionCategory["format"]; items: ChampionCategory[] }[] = [
  { group: "SINGLES", items: [...category("Men's Singles", "SINGLES"), ...category("Women's Singles", "SINGLES")] },
  {
    group: "DOUBLES",
    items: [...category("Men's Doubles", "DOUBLES"), ...category("Women's Doubles", "DOUBLES"), ...category("Mixed Doubles", "DOUBLES")],
  },
];

export const findChampionCategory = (name: string) =>
  CHAMPION_CATEGORIES.flatMap((g) => g.items).find((c) => c.name === name) ?? null;
