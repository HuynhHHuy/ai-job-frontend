import assert from "node:assert/strict";
import { test } from "node:test";
import {
  APPLICANTS_PAGE_SIZE,
  buildApplicantQuery,
  findNeighbours,
  hasScoredContentChanged,
  parseApplicantParams,
} from "./applicants.ts";

const parse = (query: string) =>
  parseApplicantParams(new URLSearchParams(query));

test("applicant filters survive a round trip through the URL (APP-04, APP-05 AC5)", () => {
  const query = "?status=REVIEWING&minScore=0&maxScore=80&page=3";
  assert.equal(buildApplicantQuery(parse(query)), query);
  assert.equal(buildApplicantQuery(parse("")), "");
});

test("filters the API would reject are dropped", () => {
  const defaults = { page: 1, pageSize: APPLICANTS_PAGE_SIZE };
  assert.deepEqual(parse("status=NOPE&minScore=101&maxScore=-1&page=0"), defaults);
  assert.deepEqual(parse("minScore=80&maxScore=20"), defaults);
  assert.deepEqual(parse("minScore=7.5&page=99999"), defaults);
});

test("only edits to scored content count as a change (JOB-03 AC6)", () => {
  const job = {
    title: "Backend",
    level: "FRESHER",
    workMode: "HYBRID",
    requiredSkills: ["nodejs", "sql"],
    niceToHaveSkills: [],
    requirements: "r",
    description: "d",
  } as const;
  const copy = (changes = {}) => ({
    ...job,
    requiredSkills: [...job.requiredSkills],
    niceToHaveSkills: [],
    ...changes,
  });
  assert.equal(
    hasScoredContentChanged(copy(), copy({ requiredSkills: ["sql", "nodejs"], deadline: "x" })),
    false,
  );
  assert.equal(hasScoredContentChanged(copy(), copy({ requirements: "r2" })), true);
});

test("Prev/Next follow the list order across pages (APP-05 AC5)", () => {
  const page = ["c", "d"];
  assert.deepEqual(findNeighbours("c", 2, page, ["a", "b"], ["e"]), {
    prev: { id: "b", page: 1 },
    next: { id: "d", page: 2 },
  });
  assert.deepEqual(findNeighbours("d", 2, page, ["a", "b"], ["e"]), {
    prev: { id: "c", page: 2 },
    next: { id: "e", page: 3 },
  });
  assert.deepEqual(findNeighbours("a", 1, ["a"], [], []), { prev: null, next: null });
  assert.deepEqual(findNeighbours("gone", 1, page, [], []), { prev: null, next: null });
});
