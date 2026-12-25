import assert from "node:assert/strict";
import test from "node:test";
import {
  calculateSkillMatch,
  extractSkillsFromText,
  normalizeSkill,
} from "../matcher";

test("normalizeSkill trims, lowercases, and collapses whitespace", () => {
  assert.equal(normalizeSkill("  Tailwind   CSS "), "tailwind css");
  assert.equal(normalizeSkill("Next.js"), "next.js");
});

test("extractSkillsFromText recognizes canonical names and aliases", () => {
  const text =
    "Worked with ReactJS, NextJS, Postgres, C++, GenAI, CI/CD, and RESTful APIs.";
  const skills = new Set(extractSkillsFromText(text));
  for (const expected of [
    "React",
    "Next.js",
    "PostgreSQL",
    "C++",
    "CI/CD",
    "LLMs",
    "REST API",
  ]) {
    assert.ok(skills.has(expected), `Expected skill "${expected}" to be detected`);
  }
});

test("extractSkillsFromText returns empty array for blank resume", () => {
  assert.deepEqual(extractSkillsFromText(""), []);
  assert.deepEqual(extractSkillsFromText("   \n\t "), []);
});

test("calculateSkillMatch returns 0% when no resume data is provided", () => {
  const result = calculateSkillMatch(
    ["React", "TypeScript", "CSS"],
    ["Next.js"],
    "",
    []
  );
  assert.equal(result.hasResumeData, false);
  assert.equal(result.score, 0);
  assert.deepEqual(result.matchedSkills, []);
  assert.deepEqual(result.missingSkills, ["React", "TypeScript", "CSS"]);
  assert.deepEqual(result.matchedNiceSkills, []);
});

test("calculateSkillMatch weights must-have 80% and nice-to-have 20%", () => {
  // 2 of 4 must-have = 0.5 * 80 = 40; 1 of 2 nice-to-have = 0.5 * 20 = 10 => 50%
  const result = calculateSkillMatch(
    ["Python", "FastAPI", "SQL", "Redis"],
    ["Docker", "Kubernetes"],
    "Built services with Python, FastAPI, and Docker.",
    []
  );
  assert.equal(result.hasResumeData, true);
  assert.equal(result.score, 50);
  assert.deepEqual(result.matchedSkills, ["Python", "FastAPI"]);
  assert.deepEqual(result.missingSkills, ["SQL", "Redis"]);
  assert.deepEqual(result.matchedNiceSkills, ["Docker"]);
});

test("calculateSkillMatch combines savedSkills and resumeText aliases", () => {
  const result = calculateSkillMatch(
    ["React", "PostgreSQL", "TypeScript"],
    ["Tailwind CSS"],
    "Experienced with Postgres and Tailwind.",
    ["ReactJS", "TypeScript"]
  );
  assert.equal(result.score, 100);
  assert.deepEqual(result.missingSkills, []);
  assert.deepEqual(result.matchedNiceSkills, ["Tailwind CSS"]);
});

test("calculateSkillMatch returns 100% when all must-have match and no nice-to-have exist", () => {
  const result = calculateSkillMatch(
    ["Python", "Git"],
    [],
    "Used Python and Git daily.",
    []
  );
  assert.equal(result.score, 100);
  assert.deepEqual(result.matchedSkills, ["Python", "Git"]);
  assert.deepEqual(result.missingSkills, []);
});
