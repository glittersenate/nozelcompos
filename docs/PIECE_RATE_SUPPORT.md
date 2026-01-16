# Piece Rate and Commission Worker Support

This document describes the piece rate and commission worker support added to the compliance checker.

## Overview

The compliance system now supports piece-rate and commission-based workers in addition to hourly and salaried employees. This ensures that workers compensated by work output or sales volume also meet minimum wage requirements.

## CSV Field: `pay_type`

The `pay_type` field is optional and indicates how an employee is compensated:

- **`hourly`** (default): Standard hourly wage
- **`salary`**: Fixed annual salary
- **`piece_rate`**: Paid per unit of work completed (e.g., per garment sewn, per bushel harvested)
- **`commission`**: Paid as a percentage of sales or output value

### Parsing and Normalization

The CSV parser automatically normalizes various spellings:

- "Piece rate", "piece_rate", "piecerate" → `piece_rate`
- "Commission", "commiss\*" → `commission`
- "Salary", "sal\*" → `salary`
- "Hourly", "wage" → `hourly`

If `pay_type` is not provided, the system defaults to `hourly`.

## CSV Field: `rest_break_pay` (California piece-rate only)

The optional `rest_break_pay` field applies to California piece-rate workers:

- **Value**: Numeric amount paid separately for required rest breaks (in dollars)
- **CA Labor Code §226.2**: Rest breaks must be paid separately and cannot be waived
- **Calculation**: 10 minutes of paid rest per 4 hours worked, paid at the effective hourly rate
- **Example**: Worker earning $16/hr (piece-rate) working 40 hours = 10 rest breaks × 10 min = 100 min = $2.67 in separate rest break pay required

If `rest_break_pay` is not provided or insufficient, the system flags a violation with the shortfall amount.

### Validation Logic

For California piece-rate workers:

1. **Required Rest Break Minutes**: `ceil(hours_worked / 4) × 10`
2. **Required Rest Break Pay**: `(required_minutes / 60) × effective_hourly_rate`
3. **Shortfall**: `required_pay - provided_rest_break_pay`
4. **Result**: If shortfall > $0.01, flag "piece_rate_rest_break" violation

## Compliance Checks for Piece Rate

### Piece Rate Minimum Wage Check

The `checkPieceRateCompliance()` function validates that piece-rate and commission workers meet minimum wage requirements:

1. **Effective Hourly Rate Calculation**: `gross_pay / hours_worked`
2. **Minimum Wage Lookup**: Retrieves state and region-specific minimum wage
3. **Violation Detection**: If effective rate < minimum wage, flags a critical violation
4. **Back Wages Calculation**: `(minWage - effectiveRate) × hours_worked`

### CA-Specific: Rest Break Pay Check

The `checkPieceRateRestBreakCompliance()` function (California only) validates separate rest break compensation:

1. **Required Break Duration**: 10 minutes per 4 hours worked
2. **Required Break Pay**: `(required_minutes / 60) × effective_hourly_rate`
3. **Provided Break Pay**: From `rest_break_pay` field (default $0 if missing)
4. **Violation Detection**: If provided < required, flags a "piece_rate_rest_break" violation with shortfall amount

Note: Rest break pay must be separate from gross_pay per CA Labor Code §226.2.

## Loophole Detection for Piece Rate

Two loopholes are detected for piece-rate workers:

1. **`piece_rate_below_minimum`**: Piece-rate worker earning below minimum wage (uses consistent year/region parameters)
2. **`piece_rate_rest_break_verification_needed`** (CA only): Separate rest break compensation must be verified

## Law Citations

Piece rate citations added to all states:

- **CA**: CA Labor Code §226.2, §1194
- **NY**: NY Labor Law §652, 12 NYCRR §142-2.2
- **TX, FL, IL, WA**: FLSA §206(a), 29 CFR §778.111
- **INDIA**: Factories Act, 1948

## Testing Scenarios

### Scenario 1: CA Piece Rate Worker - Compliant

```
Name: John Doe
Location: CA
Hours Worked: 40
Gross Pay: $800
Pay Type: piece_rate
Effective Rate: $20/hr
CA Minimum Wage: $16.90/hr
Result: No violation
```

### Scenario 2: CA Piece Rate Worker - Below Minimum

```
Name: Jane Smith
Location: CA
Hours Worked: 40
Gross Pay: $600
Pay Type: piece_rate
Effective Rate: $15/hr
CA Minimum Wage: $16.90/hr
Result: Critical violation (minimum wage shortfall)
Back Wages: $76 [(16.90 - 15) × 40]
Rest Break Pay: Missing (10 breaks × 10 min = $2.53 required)
Rest Break Violation: Shortfall of $2.53
```

### Scenario 2b: CA Piece Rate Worker - Rest Break Underpaid

```
Name: Jane Smith
Location: CA
Hours Worked: 40
Gross Pay: $700 (piece-rate)
Rest Break Pay: $1.00 (provided)
Effective Rate: $17.50/hr
CA Minimum Wage: $16.90/hr (met)
Result: High violation (rest break shortfall only)
Required Rest Break Pay: $2.92 (10 breaks × 10 min)
Shortfall: $1.92
```

### Scenario 3: Commission Worker

```
Name: Mike Johnson
Location: CA
Hours Worked: 45
Gross Pay: $720
Pay Type: commission
Effective Rate: $16/hr
CA Minimum Wage: $16.90/hr
Result: Critical violation
Back Wages: $40.50 [(16.90 - 16) × 45]
```

### Scenario 4: Hourly Worker - No Change

```
Name: Regular Employee
Location: CA
Hours Worked: 40
Gross Pay: $680
Pay Type: hourly
Hourly Rate: $17/hr
Result: No change to existing hourly logic
```

## Regional Minimum Wages

The system correctly applies regional minimum wages for piece-rate and commission workers:

- **IL**: Chicago vs State (loophole detection uses consistent year/region)
- **WA**: Seattle vs State (loophole detection uses consistent year/region)
- **NY**: NYC, Long Island, Westchester, Rest of State

## Integration with GPT-4 Analysis

The GPT-4 prompt now includes:

- `Pay Type` field in employee data
- Recognition of `piece_rate_minimum_wage`, `commission_below_minimum`, and `piece_rate_rest_break` violation types
- Reference to piece rate law citations for enhanced analysis

## Loophole Detection Year and Region Consistency

The `detectCommonLoopholes()` function now:

- Accepts a `year` parameter (default 2024) for consistent minimum wage lookups
- Applies region-aware logic identical to `checkPieceRateCompliance()` for piece-rate workers
- Uses the same region derivation (location split, region field, city detection for Chicago/Seattle)
- Passes consistent year from analyzer (2024) to all compliance checks and loopholes

## File Changes

- `lib/csv-parser.ts`:
  - Added `pay_type` field and parsing/normalization logic
  - Added `rest_break_pay` field for CA piece-rate rest break validation
  - Updated validation to accept `pay_type` as valid compensation field (Comment 1)
- `lib/state-rules.ts`:
  - Added `checkPieceRateCompliance()` function with region-aware minimum wage
  - Added `checkPieceRateRestBreakCompliance()` for CA rest break pay validation (Comment 2)
  - Updated `checkMinWageViolation()` to skip piece-rate workers
  - Updated `detectCommonLoopholes()` with `year` parameter and region-aware piece-rate detection (Comment 3)
  - Added pieceRate citations to all state rules
- `lib/compliance-analyzer.ts`:
  - Imported `checkPieceRateCompliance` and `checkPieceRateRestBreakCompliance`
  - Integrated both piece rate checks into analysis pipeline
  - Pass consistent year (2024) to `detectCommonLoopholes()`
  - Updated GPT-4 prompt for pay type and new violation types

## Sample CSV

See `docs/piece-rate-sample.csv` for example rows with various pay types and states.
