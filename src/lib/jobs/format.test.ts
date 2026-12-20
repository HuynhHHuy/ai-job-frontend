import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildJobSearchQuery,
  formatDateVi,
  formatSalary,
  parseJobSearchParams,
} from "./format.ts";

describe("jobs format helpers", () => {
  it("formats VND and USD salaries including negotiable and open bounds", () => {
    assert.equal(formatSalary(null, null, "VND"), "Thoả thuận");
    assert.equal(
      formatSalary(15_000_000, 25_000_000, "VND"),
      "15 triệu – 25 triệu VND",
    );
    assert.equal(formatSalary(20_000_000, null, "VND"), "Từ 20 triệu VND");
    assert.equal(formatSalary(null, 30_000_000, "VND"), "Đến 30 triệu VND");
    assert.equal(formatSalary(1500, 2500, "USD"), "$1,500 – $2,500");
  });

  it("formats ISO dates to DD/MM/YYYY", () => {
    assert.equal(formatDateVi("2026-12-31"), "31/12/2026");
    assert.equal(formatDateVi("2026-01-05T08:30:00.000Z"), "05/01/2026");
  });

  it("parses valid URLSearchParams and drops invalid values", () => {
    const sp = new URLSearchParams(
      "q=nodejs&location=HCM&workMode=REMOTE&level=INVALID&salaryMin=10000000&salaryMax=abc&sort=salary&page=2",
    );
    assert.deepEqual(parseJobSearchParams(sp), {
      q: "nodejs",
      location: "HCM",
      workMode: "REMOTE",
      salaryMin: 10_000_000,
      sort: "salary",
      page: 2,
      pageSize: 12,
    });
  });

  it("builds clean search query URLs omitting defaults", () => {
    assert.equal(buildJobSearchQuery({ page: 1, sort: "newest" }), "/");
    assert.equal(
      buildJobSearchQuery({ q: "react", workMode: "HYBRID", page: 2 }),
      "/?q=react&workMode=HYBRID&page=2",
    );
  });
});
