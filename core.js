"use strict";

const SLOT_COUNT = 4;
const SLOT_NAMES = ["A", "B", "C", "D"];

function gcd(a, b) {
  a = a < 0n ? -a : a;
  b = b < 0n ? -b : b;
  while (b !== 0n) [a, b] = [b, a % b];
  return a;
}

function rational(numerator, denominator = 1n) {
  let n = BigInt(numerator);
  let d = BigInt(denominator);
  if (d === 0n) throw new RangeError("zero denominator");
  if (d < 0n) [n, d] = [-n, -d];
  const divisor = gcd(n, d);
  return { n: n / divisor, d: d / divisor };
}

const ZERO = rational(0n);
const ONE = rational(1n);
const add = (a, b) => rational(a.n * b.d + b.n * a.d, a.d * b.d);
const sub = (a, b) => rational(a.n * b.d - b.n * a.d, a.d * b.d);
const mul = (a, b) => rational(a.n * b.n, a.d * b.d);
const div = (a, b) => {
  if (b.n === 0n) throw new RangeError("division by zero");
  return rational(a.n * b.d, a.d * b.n);
};
const isZero = (a) => a.n === 0n;
const format = (a) => a.d === 1n ? a.n.toString() : `${a.n}/${a.d}`;

function maskRows(mask) {
  return SLOT_NAMES.map((_, i) => (mask >> i) & 1);
}

function validateMask(mask, field = "mask") {
  if (!Number.isInteger(mask) || mask < 1 || mask > 15) {
    throw new TypeError(`${field} must be an integer from 1 through 15`);
  }
  return mask;
}

function validateScope(scope, field = "scope") {
  if (typeof scope !== "string" || scope.trim() === "") {
    throw new TypeError(`${field} must be a non-empty string`);
  }
  return scope.trim();
}

function validateHistory(history) {
  if (!Array.isArray(history)) throw new TypeError("history must be an array");
  return history.map((release, index) => {
    if (!release || typeof release !== "object" || Array.isArray(release)) {
      throw new TypeError(`history[${index}] must be an object`);
    }
    return {
      mask: validateMask(release.mask, `history[${index}].mask`),
      scope: validateScope(release.scope, `history[${index}].scope`),
      index,
    };
  });
}

// Solve sum_j coefficient[j] * rows[j] = target over Q. Free variables are
// fixed to zero, yielding a deterministic witness when one exists.
function solveRowCombination(rows, target) {
  const variableCount = rows.length;
  const matrix = Array.from({ length: SLOT_COUNT }, (_, coordinate) => [
    ...rows.map((row) => rational(BigInt(row[coordinate]))),
    target[coordinate],
  ]);
  const pivotColumns = [];
  let pivotRow = 0;

  for (let column = 0; column < variableCount && pivotRow < SLOT_COUNT; column += 1) {
    let selected = pivotRow;
    while (selected < SLOT_COUNT && isZero(matrix[selected][column])) selected += 1;
    if (selected === SLOT_COUNT) continue;
    [matrix[pivotRow], matrix[selected]] = [matrix[selected], matrix[pivotRow]];

    const pivot = matrix[pivotRow][column];
    matrix[pivotRow] = matrix[pivotRow].map((value) => div(value, pivot));
    for (let row = 0; row < SLOT_COUNT; row += 1) {
      if (row === pivotRow || isZero(matrix[row][column])) continue;
      const factor = matrix[row][column];
      matrix[row] = matrix[row].map((value, j) => sub(value, mul(factor, matrix[pivotRow][j])));
    }
    pivotColumns.push(column);
    pivotRow += 1;
  }

  for (let row = 0; row < SLOT_COUNT; row += 1) {
    const allZero = matrix[row].slice(0, variableCount).every(isZero);
    if (allZero && !isZero(matrix[row][variableCount])) return null;
  }

  const coefficients = Array.from({ length: variableCount }, () => ZERO);
  pivotColumns.forEach((column, row) => {
    coefficients[column] = matrix[row][variableCount];
  });
  return coefficients;
}

function relevantHistory(history, scope) {
  return history.filter((release) => release.scope === "public" || release.scope === scope);
}

function witnessFor(releases, slot) {
  const target = Array.from({ length: SLOT_COUNT }, (_, i) => rational(i === slot ? 1n : 0n));
  const coefficients = solveRowCombination(releases.map((release) => maskRows(release.mask)), target);
  if (!coefficients) return null;
  const terms = coefficients
    .map((coefficient, index) => ({
      releaseIndex: releases[index].index,
      releaseScope: releases[index].scope,
      mask: releases[index].mask,
      coefficient: format(coefficient),
      proposed: releases[index].proposed === true,
    }))
    .filter((term) => term.coefficient !== "0");
  return {
    slot: SLOT_NAMES[slot],
    slotIndex: slot,
    coefficients: coefficients.map(format),
    terms,
    equation: terms.map((term) => `${term.coefficient}·release[${term.proposed ? "proposed" : term.releaseIndex}]`).join(" + "),
  };
}

function assessScope(history, proposed, scope) {
  const visible = relevantHistory(history, scope);
  const releases = [...visible, { ...proposed, index: "proposed", proposed: true }];
  const exposed = [];
  for (let slot = 0; slot < SLOT_COUNT; slot += 1) {
    const witness = witnessFor(releases, slot);
    if (witness) exposed.push(witness);
  }
  return {
    scope,
    priorReleaseIndexes: visible.map((release) => release.index),
    exposed,
  };
}

/**
 * Preview an additive aggregate release over four fixed confidential slots.
 *
 * history: [{ mask: 1..15, scope: "public" | recipient-group-name }]
 * mask: bit 0=A, bit 1=B, bit 2=C, bit 3=D; set bits are included in the sum.
 * scope: "public" or a recipient-group name.
 *
 * This checks exact rational row-span isolation only; it does not inspect
 * plaintext amounts or infer knowledge outside the supplied release history.
 */
function preview({ history, mask, scope }) {
  const normalizedHistory = validateHistory(history);
  const normalizedMask = validateMask(mask);
  const normalizedScope = validateScope(scope);
  const proposed = { mask: normalizedMask, scope: normalizedScope };

  let recipientScopes;
  if (normalizedScope === "public") {
    recipientScopes = [...new Set(["public", ...normalizedHistory.map((release) => release.scope)])];
  } else {
    recipientScopes = [normalizedScope];
  }

  const assessments = recipientScopes.map((recipientScope) => assessScope(normalizedHistory, proposed, recipientScope));
  const exposedBySlot = new Map();
  for (const assessment of assessments) {
    for (const witness of assessment.exposed) {
      const previous = exposedBySlot.get(witness.slot);
      if (!previous || assessment.scope === "public") {
        exposedBySlot.set(witness.slot, { ...witness, recipientScope: assessment.scope });
      }
    }
  }

  const exposed = SLOT_NAMES.filter((name) => exposedBySlot.has(name)).map((name) => exposedBySlot.get(name));
  const priorSameScope = relevantHistory(normalizedHistory, normalizedScope);
  const proposedRow = maskRows(normalizedMask).map((bit) => rational(BigInt(bit)));
  const redundant = solveRowCombination(priorSameScope.map((release) => maskRows(release.mask)), proposedRow) !== null;
  const assumptions = [
    "Each release is an exact additive sum over the same fixed A/B/C/D slots.",
    "Only the supplied history is modeled; unrecorded disclosures and outside knowledge are excluded.",
    "A recipient knows public releases and releases tagged to that same recipient scope.",
    "A public proposal is checked against every known scoped recipient's prior history because new public data expands everyone’s view.",
    "Exact row-span isolation is a sufficient algebraic disclosure witness, not a complete model of privacy risk.",
  ];

  return {
    allowed: exposed.length === 0,
    exposed,
    redundant,
    proposed: { mask: normalizedMask, members: SLOT_NAMES.filter((_, i) => (normalizedMask >> i) & 1), scope: normalizedScope },
    recipientAssessments: assessments,
    assumptions,
  };
}

/** Baseline cohort-size check, included to contrast with composition analysis. */
function meetsMinimumCohort(mask, minimum = 2) {
  validateMask(mask);
  if (!Number.isInteger(minimum) || minimum < 1 || minimum > SLOT_COUNT) {
    throw new TypeError("minimum must be an integer from 1 through 4");
  }
  let count = 0;
  for (let bit = 0; bit < SLOT_COUNT; bit += 1) count += (mask >> bit) & 1;
  return count >= minimum;
}

export { SLOT_NAMES, preview, meetsMinimumCohort };
