import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  addSkills,
  findOverlappingSkills,
  MAX_SKILL_LENGTH,
  MAX_SKILLS_PER_LIST,
  parseSkillInput,
  removeSkill,
} from "./skills.ts";

describe("recruiter skill helpers", () => {
  it("normalizes, deduplicates, trims comma/newline input, and caps length at 50", () => {
    assert.deepEqual(
      parseSkillInput(" NodeJS, TypeScript \n nodejs,\n  SQL ,   "),
      ["nodejs", "typescript", "sql"],
    );
    assert.deepEqual(parseSkillInput("   , \n  "), []);
    const longSkill = "a".repeat(80);
    assert.equal(parseSkillInput(longSkill)[0]?.length, MAX_SKILL_LENGTH);
  });

  it("caps added skills at MAX_SKILLS_PER_LIST (15) by default and removes cleanly", () => {
    const twentySkills = Array.from({ length: 20 }, (_, i) => `skill-${i}`).join(",");
    const capped = addSkills([], twentySkills);
    assert.equal(capped.length, MAX_SKILLS_PER_LIST);

    const afterAdd = addSkills(["nodejs"], "NodeJS, Postgres, Docker", 3);
    assert.deepEqual(afterAdd, ["nodejs", "postgres", "docker"]);
    assert.deepEqual(removeSkill(afterAdd, "postgres"), ["nodejs", "docker"]);
  });

  it("detects overlaps between required and nice-to-have skills", () => {
    assert.deepEqual(
      findOverlappingSkills(["nodejs", "sql"], ["docker", "sql", "redis"]),
      ["sql"],
    );
  });
});
