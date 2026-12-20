export const MAX_SKILLS_PER_LIST = 15;
export const MAX_SKILL_LENGTH = 50;

/** Normalizes and splits comma/newline-separated skill text into unique lowercase tags (<= 50 chars). */
export function parseSkillInput(raw: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of raw.split(/[,\n]/)) {
    const cleaned = part.trim().toLowerCase().slice(0, MAX_SKILL_LENGTH).trim();
    if (cleaned.length > 0 && !seen.has(cleaned)) {
      seen.add(cleaned);
      out.push(cleaned);
    }
  }
  return out;
}

/** Appends normalized skills from `raw` into `current` without duplicates, capped at `max` (default 15). */
export function addSkills(
  current: readonly string[],
  raw: string,
  max = MAX_SKILLS_PER_LIST,
): string[] {
  const existing = new Set(current);
  const next = [...current];
  for (const skill of parseSkillInput(raw)) {
    if (next.length >= max) break;
    if (!existing.has(skill)) {
      existing.add(skill);
      next.push(skill);
    }
  }
  return next;
}

export function removeSkill(
  current: readonly string[],
  target: string,
): string[] {
  return current.filter((skill) => skill !== target);
}

/** Returns skills that appear in both required and nice-to-have lists (JOB-02 AC4). */
export function findOverlappingSkills(
  requiredSkills: readonly string[],
  niceToHaveSkills: readonly string[],
): string[] {
  const requiredSet = new Set(requiredSkills);
  return niceToHaveSkills.filter((skill) => requiredSet.has(skill));
}
