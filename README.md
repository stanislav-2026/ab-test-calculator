# A/B Test Calculator

Sizes an A/B test before it starts (visitors per version and days) and reads a finished 50/50 test: difference, two-sided p-value and confidence interval.

Web version, no sign-up: https://staspirogov.pro/tools/ab-test-calculator/

This repository holds the same formulas as the web page, as one TypeScript function with no runtime dependencies. It reads nothing and sends nothing: you pass numbers in, you get numbers back.

## Use it

Requires Node.js 20 or newer.

```
git clone https://github.com/stanislav-2026/ab-test-calculator.git
cd ab-test-calculator
npm ci
npm test
```

`npm test` builds the code and runs 8 worked examples from `test/cases.json`.

```js
import { calculate } from './dist/index.js';

const result = calculate({
  "confidence_pct": 95,
  "mode": "plan",
  "baseline_pct": 3,
  "relative_mde_pct": 20,
  "power_pct": 80,
  "visitors_per_day": 1000
});
console.log(result);
```

Output (unrounded, shortened to the main fields):

```json
{
  "ok": true,
  "formula_version": "1.0.0",
  "metrics": {
    "expected_pct": 3.6,
    "absolute_mde_pp": 0.6,
    "n_per_arm": 13914,
    "n_total": 27828,
    "days": 28
  },
  "warnings": []
}
```

The full result also carries `warning_details` with a plain explanation of each warning and `assumptions`, the list of what the numbers take for granted. Bad input does not throw: you get `{ ok: false, error: { code, field, message } }`.

## Inputs

Percent fields end in `_pct` and use a 0 to 100 scale: 3 means 3%. Money is a plain number in one currency, with no currency sign. An empty field and a zero are different things: leave a field out if you do not know the value.

**Mode `plan`**

| Field | Type | Required | What it is |
|---|---|---|---|
| `mode` | `plan` | yes | plan to size a test before it starts, evaluate to read a finished test. |
| `confidence_pct` | number | no, default 95 | Two-sided confidence level in percent, for example 95. |
| `baseline_pct` | number | yes | Current conversion rate of version A. Percent on a 0 to 100 scale: 3 means 3%. |
| `relative_mde_pct` | number | yes | Smallest relative lift worth detecting, in percent of the baseline: 20 means 3% → 3.6%. |
| `power_pct` | number | no, default 80 | Chance to detect the lift if it is real, in percent. |
| `visitors_per_day` | number | no | Total daily visitors entering the test, both versions together. |

**Mode `evaluate`**

| Field | Type | Required | What it is |
|---|---|---|---|
| `mode` | `evaluate` | yes | plan to size a test before it starts, evaluate to read a finished test. |
| `confidence_pct` | number | no, default 95 | Two-sided confidence level in percent, for example 95. |
| `n_a` | integer | yes | Independent users who saw version A. Whole number. |
| `x_a` | integer | yes | Users who converted in version A. Whole number. |
| `n_b` | integer | yes | Independent users who saw version B. Whole number. |
| `x_b` | integer | yes | Users who converted in version B. Whole number. |

`inputSchema()` returns the same table as JSON Schema.

## Results

| Metric | Unit |
|---|---|
| `expected_pct` | percent |
| `absolute_mde_pp` | percentage points |
| `n_per_arm` | users per variant |
| `n_total` | users |
| `days` | days |
| `a_pct` | percent |
| `b_pct` | percent |
| `delta_pp` | percentage points, B minus A |
| `relative_lift_pct` | percent of A |
| `z` | z-score |
| `p_value` | two-sided probability |
| `ci_low_pp` | percentage points |
| `ci_high_pp` | percentage points |
| `decision` | a | b | inconclusive | insufficient_data |

A metric that cannot be calculated is `null` and comes with a warning code.

## Formulas

Percent inputs are already divided by 100 in the formulas below.

Two mutually exclusive modes. `z(q)` is the inverse standard normal CDF, `α = 1 − confidence`.

Mode `plan`, sample size for a two-sided test of two proportions with a 50/50 split:

```
p1 = baseline,  p2 = p1 × (1 + relative_mde),  p̄ = (p1 + p2) / 2
n_per_arm = ceil( ( z(1 − α/2) × √(2 p̄ (1 − p̄)) + z(power) × √(p1(1 − p1) + p2(1 − p2)) )² / (p2 − p1)² )
n_total   = 2 × n_per_arm
days      = ceil(n_total / visitors_per_day)        (null when visitors_per_day is not given)
expected_pct = 100 × p2,  absolute_mde_pp = 100 × (p2 − p1)
```

A lift that would take `p2` to 100% or more is an error (`OUT_OF_RANGE`).

Mode `evaluate`, for visitors `n` and conversions `x` in versions A and B:

```
a = x_a / n_a,  b = x_b / n_b,  delta = b − a
relative_lift_pct = 100 × (b / a − 1)               (null when a = 0, warning ZERO_BASELINE)
pooled = (x_a + x_b) / (n_a + n_b)
z       = delta / √( pooled (1 − pooled) (1/n_a + 1/n_b) )
p_value = two-sided normal tail of |z|
interval = delta ± z(1 − α/2) × √( a(1 − a)/n_a + b(1 − b)/n_b )
decision = b or a when p_value < α (by the sign of delta), otherwise inconclusive
```

If any group has fewer than 5 conversions or fewer than 5 non-conversions, `z`, `p_value` and the interval are `null`, the decision is `insufficient_data` and `SMALL_SAMPLE` is raised.

Nothing is rounded. Round for display in your own interface.

## Limits

Two versions, a 50/50 split, a binary outcome, each user counted once and independent. One comparison checked once: several variants, several metrics or early stopping need a correction that is not applied. Fewer than 5 conversions or non-conversions in a group gives no p-value. A result without a proven difference does not prove the versions are equal.

This is arithmetic on the numbers you provide. It is not financial, tax or legal advice and it does not promise business results.

## Versioning

`formula_version` in every result is `1.0.0`. It changes whenever the same input would give a different result.

## Author

Stanislav Pirogov, performance marketing specialist. https://staspirogov.pro/about/

## License

MIT. See [LICENSE](LICENSE).
