// Runs every worked example in cases.json against the built module.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { calculate, inputSchema, FORMULA_VERSION, info } from '../dist/index.js';

const { tolerance, cases } = JSON.parse(readFileSync(new URL('./cases.json', import.meta.url), 'utf8'));
const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

function check(expected, value, path) {
  if (typeof expected === 'number') {
    assert.ok(Number.isFinite(value) && Math.abs(expected - value) <= tolerance.absolute + tolerance.relative * Math.abs(expected), `${path}: expected ${expected}, got ${JSON.stringify(value)}`);
  } else if (Array.isArray(expected)) {
    assert.ok(Array.isArray(value), `${path}: expected a list`);
    for (const item of expected) assert.ok(value.includes(item), `${path}: missing ${item}`);
  } else if (isObject(expected)) {
    assert.ok(isObject(value), `${path}: expected an object`);
    for (const [k, v] of Object.entries(expected)) { assert.ok(Object.hasOwn(value, k), `${path}.${k} is missing`); check(v, value[k], `${path}.${k}`); }
  } else assert.equal(value, expected, path);
}

for (const c of cases) test(c.id, () => check(c.expect, calculate(c.input), c.id));

test('results carry the formula version and never Infinity or NaN', () => {
  for (const c of cases) {
    const r = calculate(c.input);
    assert.equal(r.formula_version, FORMULA_VERSION);
    assert.ok(!/Infinity|NaN/.test(JSON.stringify(r, (_k, v) => (typeof v === 'number' && !Number.isFinite(v) ? String(v) : v))));
  }
});

test('bad input returns an error object and does not throw', () => {
  for (const input of [undefined, null, 5, 'x', [], { no_such_field: 1 }, JSON.parse('{"__proto__":{"x":1}}')]) {
    const r = calculate(input);
    assert.equal(r.ok, false); assert.equal(typeof r.error.code, 'string'); assert.equal(typeof r.error.message, 'string');
  }
  assert.equal({}.x, undefined);
});

test('the schema describes the same fields the code accepts', () => {
  const flat = inputSchema(true);
  assert.equal(flat.type, 'object'); assert.equal(flat.additionalProperties, false);
  assert.ok(Object.keys(flat.properties).length > 0); assert.ok(info.url.startsWith('https://'));
});
