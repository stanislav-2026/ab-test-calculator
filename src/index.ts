// A/B Test Calculator by Stanislav Pirogov — https://staspirogov.pro/tools/ab-test-calculator/
// One deterministic calculator as a pure function. No DOM, no network, no telemetry.
import { abTest as tool } from './tools/abTest.ts';
import { type Tool, type Result, type Fields, type Field, FORMULA_VERSION, MAX_VALUE, InputError, Out, validate } from './engine.ts';

export type { Result, Success, Failure, CalcError, Warning, ErrorCode, Tool, Field, Fields } from './engine.ts';
export { FORMULA_VERSION } from './engine.ts';

const tools: readonly Tool[] = [tool];
const toolNames = tools.map((t) => t.name);
const byName = new Map(tools.map((t) => [t.name, t]));

function run(tool: string, input: unknown): Result {
  const t = byName.get(tool);
  if (!t) return { ok: false, formula_version: FORMULA_VERSION, error: { code: 'UNKNOWN_TOOL', message: `Unknown tool: ${String(tool)}. Use one of: ${toolNames.join(', ')}.` } };
  try {
    let fields = t.fields;
    if (t.modes) {
      const m = (input as Record<string, unknown> | null)?.[t.modeField!];
      if (input === null || typeof input !== 'object' || Array.isArray(input)) throw new InputError('INVALID_INPUT', 'Input must be an object.');
      if (typeof m !== 'string' || !Object.hasOwn(t.modes, m)) throw new InputError('INVALID_MODE', `Choose a mode: ${Object.keys(t.modes).join(', ')}.`, t.modeField);
      fields = t.modes[m];
    }
    const values = validate(fields!, input), out = new Out();
    t.run(values, out);
    return out.done(t.name, values);
  } catch (e) {
    if (e instanceof InputError) return { ok: false, tool: t.name, formula_version: FORMULA_VERSION, error: { code: e.code, ...(e.field ? { field: e.field } : {}), message: e.message } };
    throw e;
  }
}


// ── JSON Schema (draft 2020-12) generated from the same field tables that validate input ──
type Schema = Record<string, unknown>;
function fieldSchema(f: Field): Schema {
  if (f.kind === 'group') return objectSchema(f.fields!, f.description);
  if (f.kind === 'currency') return { type: 'string', pattern: '^[A-Z]{3}$', default: f.default, description: f.description };
  if (f.kind === 'enum') {
    const type = f.values!.every((v) => typeof v === 'string') ? 'string' : 'number';
    return f.values!.length === 1 ? { type, const: f.values![0], description: f.description } : { type, enum: f.values, description: f.description };
  }
  const s: Schema = { type: f.kind === 'count' ? 'integer' : 'number', description: f.description };
  const min = f.min ?? 0, max = f.max ?? (f.kind === 'pct' ? 100 : MAX_VALUE);
  if (f.positive && min === 0) s.exclusiveMinimum = 0; else s.minimum = min;
  s.maximum = max;
  if (f.default !== undefined) s.default = f.default;
  return s;
}
function objectSchema(fields: Fields, description?: string): Schema {
  return { type: 'object', ...(description ? { description } : {}), additionalProperties: false,
    required: Object.entries(fields).filter(([, f]) => f.required).map(([k]) => k),
    properties: Object.fromEntries(Object.entries(fields).map(([k, f]) => [k, fieldSchema(f)])) };
}
function schemaFor(tool: string, flat = false): Schema {
  const t = byName.get(tool); if (!t) throw new RangeError(`Unknown tool: ${tool}`);
  if (!t.modes) return objectSchema(t.fields!);
  const variants = Object.values(t.modes).map((f) => objectSchema(f));
  if (!flat) return { oneOf: variants };
  const merged: Fields = {}, used: Record<string, string[]> = {};
  for (const [m, fields] of Object.entries(t.modes)) for (const [k, f] of Object.entries(fields)) {
    (used[k] ??= []).push(m);
    merged[k] = k === t.modeField ? { ...f, values: Object.keys(t.modes), required: true } : { ...f, required: false, positive: false, min: f.positive ? 0 : f.min };
  }
  const all = Object.keys(t.modes).length;
  for (const [k, f] of Object.entries(merged)) if (k !== t.modeField && used[k]!.length < all) f.description += ` Only in mode ${used[k]!.join(' or ')}.`;
  return objectSchema(merged);
}
export const outputSchema: Schema = { type: 'object', required: ['ok', 'formula_version'], properties: {
  ok: { type: 'boolean' }, tool: { type: 'string' }, formula_version: { type: 'string' }, currency: { type: 'string' }, mode: { type: 'string' },
  metrics: { type: 'object', description: 'Unrounded results. null means the metric cannot be calculated; see warnings.' },
  warnings: { type: 'array', items: { type: 'string' }, description: 'Machine-readable warning codes.' },
  warning_details: { type: 'array', items: { type: 'object', required: ['code', 'message'], properties: { code: { type: 'string' }, message: { type: 'string' } } } },
  assumptions: { type: 'array', items: { type: 'string' } },
  error: { type: 'object', required: ['code', 'message'], properties: { code: { type: 'string' }, field: { type: 'string' }, message: { type: 'string' } } } } };

/** Runs the calculator. Never throws on bad input: returns { ok: false, error } instead. */
export const calculate = (input: unknown): Result => run(tool.name, input);
/** JSON Schema (draft 2020-12) of the input. Pass true for one flat object instead of one schema per mode. */
export const inputSchema = (flat = false): Schema => schemaFor(tool.name, flat);
export const info = { name: tool.name, title: tool.title, url: tool.url, summary: tool.summary, units: tool.units };
