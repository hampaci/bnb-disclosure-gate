"use strict";

import assert from "node:assert/strict";
import { SLOT_NAMES, preview, meetsMinimumCohort } from "./core.js";

function rowsFor(masks) {
  return masks.map((mask) => [0, 1, 2, 3].map((bit) => (mask >> bit) & 1));
}

// Independent rank reference: floating Gaussian elimination over tiny
// {0,1} integer matrices. Every possible minor determinant here is an integer
// with small magnitude, so the 1e-9 pivot threshold is exact for this domain.
function rank(matrix) {
  if (matrix.length === 0) return 0;
  const a = matrix.map((row) => row.map(Number));
  const height = a.length;
  const width = a[0].length;
  let pivotRow = 0;
  for (let column = 0; column < width && pivotRow < height; column += 1) {
    let selected = pivotRow;
    while (selected < height && Math.abs(a[selected][column]) < 1e-9) selected += 1;
    if (selected === height) continue;
    [a[pivotRow], a[selected]] = [a[selected], a[pivotRow]];
    const pivot = a[pivotRow][column];
    for (let c = column; c < width; c += 1) a[pivotRow][c] /= pivot;
    for (let r = 0; r < height; r += 1) {
      if (r === pivotRow) continue;
      const factor = a[r][column];
      for (let c = column; c < width; c += 1) a[r][c] -= factor * a[pivotRow][c];
    }
    pivotRow += 1;
  }
  return pivotRow;
}

function referenceExposure(historyMasks, proposedMask) {
  const allRows = rowsFor([...historyMasks, proposedMask]);
  return SLOT_NAMES.map((_, slot) => {
    const target = [0, 1, 2, 3].map((i) => Number(i === slot));
    return rank(allRows) === rank([...allRows, target]);
  });
}

function verifyWitness(witness, masks) {
  assert.equal(witness.coefficients.length, masks.length);
  const total = [0, 0, 0, 0];
  witness.coefficients.forEach((value, rowIndex) => {
    const [nText, dText] = value.split("/");
    const n = Number(nText);
    const d = Number(dText || 1);
    const coefficient = n / d;
    for (let bit = 0; bit < 4; bit += 1) total[bit] += coefficient * ((masks[rowIndex] >> bit) & 1);
  });
  total.forEach((value, i) => assert.ok(Math.abs(value - Number(i === witness.slotIndex)) < 1e-9));
}

function test(name, fn) {
  fn();
  console.log(`ok ${name}`);
}

test("minimum cohort passes individual rows but misses a three-row isolation", () => {
  const resultAB = preview({ history: [], mask: 3, scope: "public" });
  const resultBC = preview({ history: [], mask: 6, scope: "public" });
  assert.equal(meetsMinimumCohort(3, 2), true);
  assert.equal(meetsMinimumCohort(6, 2), true);
  assert.equal(resultAB.allowed, true);
  assert.equal(resultBC.allowed, true);

  const resultAC = preview({
    history: [{ mask: 3, scope: "public" }, { mask: 6, scope: "public" }],
    mask: 5,
    scope: "public",
  });
  assert.equal(meetsMinimumCohort(5, 2), true);
  assert.equal(resultAC.allowed, false);
  assert.deepEqual(resultAC.exposed.map((item) => item.slot), ["A", "B", "C"]);
  const a = resultAC.exposed.find((item) => item.slot === "A");
  assert.deepEqual(a.coefficients, ["1/2", "-1/2", "1/2"]);
  assert.equal(a.equation, "1/2·release[0] + -1/2·release[1] + 1/2·release[proposed]");
  verifyWitness(a, [3, 6, 5]);
});

test("safe overlap remains allowed and exact repeat is marked redundant", () => {
  const history = [{ mask: 3, scope: "public" }, { mask: 6, scope: "public" }];
  const cd = preview({ history, mask: 12, scope: "public" });
  assert.equal(cd.allowed, true);
  const abcd = preview({ history: [...history, { mask: 12, scope: "public" }], mask: 15, scope: "public" });
  assert.equal(abcd.allowed, true);
  assert.equal(abcd.redundant, true, "AB + CD already equals ABCD");
  const duplicate = preview({ history: [...history, { mask: 12, scope: "public" }], mask: 12, scope: "public" });
  assert.equal(duplicate.allowed, true);
  assert.equal(duplicate.redundant, true);
});

test("recipient scopes include public rows and public proposals check all known scopes", () => {
  const scoped = preview({
    history: [{ mask: 3, scope: "auditor-1" }, { mask: 6, scope: "auditor-1" }],
    mask: 5,
    scope: "auditor-1",
  });
  assert.equal(scoped.allowed, false);
  assert.equal(scoped.exposed[0].recipientScope, "auditor-1");

  const publicProposal = preview({
    history: [
      { mask: 3, scope: "auditor-1" },
      { mask: 6, scope: "auditor-1" },
    ],
    mask: 5,
    scope: "public",
  });
  assert.equal(publicProposal.allowed, false);
  assert.ok(publicProposal.recipientAssessments.some((assessment) => assessment.scope === "auditor-1"));

  const privateCanSeePublic = preview({
    history: [{ mask: 3, scope: "public" }],
    mask: 6,
    scope: "auditor-2",
  });
  assert.equal(privateCanSeePublic.allowed, true);
});

test("strict input validation", () => {
  assert.throws(() => preview({ history: {}, mask: 3, scope: "public" }), /history must be an array/);
  assert.throws(() => preview({ history: [], mask: 0, scope: "public" }), /mask must be an integer/);
  assert.throws(() => preview({ history: [{ mask: 16, scope: "public" }], mask: 1, scope: "public" }), /history\[0\]\.mask/);
  assert.throws(() => preview({ history: [], mask: 1, scope: "  " }), /scope must be a non-empty/);
  assert.throws(() => preview({ history: [{ mask: 1, scope: "" }], mask: 2, scope: "public" }), /history\[0\]\.scope/);
  assert.throws(() => meetsMinimumCohort(3, 0), /minimum must be an integer/);
});

test("exhaustive history masks agree with an independent rank oracle", () => {
  for (let historyBits = 0; historyBits < (1 << 15); historyBits += 1) {
    const historyMasks = [];
    for (let candidate = 1; candidate <= 15; candidate += 1) {
      if ((historyBits >> (candidate - 1)) & 1) historyMasks.push(candidate);
    }
    const history = historyMasks.map((mask) => ({ mask, scope: "public" }));
    for (let proposedMask = 1; proposedMask <= 15; proposedMask += 1) {
      const expected = referenceExposure(historyMasks, proposedMask);
      const result = preview({ history, mask: proposedMask, scope: "public" });
      assert.equal(result.allowed, !expected.some(Boolean), `history=${historyMasks} proposed=${proposedMask}`);
      assert.deepEqual(result.exposed.map((item) => item.slot), SLOT_NAMES.filter((_, i) => expected[i]));
      for (const witness of result.exposed) {
        verifyWitness(witness, [...historyMasks, proposedMask]);
      }
    }
  }
});

console.log("5/5 test groups passed");
