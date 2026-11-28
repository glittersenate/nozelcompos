import Papa from "papaparse";

/**
 * Canonical India payroll sheet record. Column headers are normalised into
 * these field names by `normalizeColumnName` before analysis.
 */
export interface EmployeeRecord {
  employee_name: string;
  employee_id?: string;
  state?: string;
  city?: string;
  /** Monthly gross salary (₹). */
  gross_pay?: number;
  basic_wage?: number;
  dearness_allowance?: number;
  house_rent_allowance?: number;
  other_allowances?: number;
  hours_worked?: number;
  days_worked?: number;
  pf_deducted?: number;
  esi_deducted?: number;
  tds_deducted?: number;
  gratuity_paid?: number;
  bonus_paid?: number;
  designation?: string;
  date_of_joining?: string;
  pay_type?: string;
  classification?: string;
  /** Original header → value pairs, preserved for audit/debug. */
  raw?: Record<string, string>;
  [key: string]: any;
}

export interface ParsedCSVResult {
  success: boolean;
  data: EmployeeRecord[];
  errors: string[];
  totalRows: number;
  suggestedMappings?: Record<string, string>; // unmapped_column → suggested canonical name
  dataIssues?: {
    negativePayRows: number[]; // row numbers with negative pay
    missingNameRows: number[]; // row numbers with missing names
    invalidHoursRows: number[]; // row numbers with invalid hours
    missingHourlyRateRows: number[]; // kept for result-shape compatibility
    partialRows: number[]; // rows where defaults/cleanups were applied
    anomalies: string[]; // detailed anomaly messages
    suggestedCalculations: Array<{
      rowIndex: number;
      field: string;
      suggested: number;
      derivation: string;
    }>;
  };
  warnings?: string[]; // non-fatal issues
}

export interface ValidationResult {
  isValid: boolean;
  missingColumns: string[];
  errors: string[];
  suggestedMappings?: Record<string, string>;
  dataIssues?: ParsedCSVResult["dataIssues"];
  warnings?: string[];
}

/** Name and (gross_pay OR basic_wage) are the minimum usable India sheet. */
const REQUIRED_COLUMNS = ["employee_name"];
const REQUIRED_ONE_OF = ["gross_pay", "basic_wage"];

// Synonym mapping for common Indian payroll header variants → canonical fields
const COLUMN_SYNONYMS: Record<string, string> = {
  // Employee name / id
  name: "employee_name",
  employeename: "employee_name",
  fullname: "employee_name",
  full_name: "employee_name",
  workername: "employee_name",
  worker_name: "employee_name",
  empname: "employee_name",
  employeeid: "employee_id",
  employee_id: "employee_id",
  empid: "employee_id",
  emp_id: "employee_id",

  // Location
  state: "state",
  state_name: "state",
  city: "city",
  town: "city",

  // Pay components
  grosspay: "gross_pay",
  gross: "gross_pay",
  grosssalary: "gross_pay",
  totalsalary: "gross_pay",
  totalpay: "gross_pay",
  total_pay: "gross_pay",
  salary: "gross_pay",
  wages: "gross_pay",
  basic: "basic_wage",
  basicpay: "basic_wage",
  basicwage: "basic_wage",
  da: "dearness_allowance",
  dearnessallowance: "dearness_allowance",
  hra: "house_rent_allowance",
  houserentallowance: "house_rent_allowance",
  rentallowance: "house_rent_allowance",
  otherallowances: "other_allowances",
  allowances: "other_allowances",
  specialallowance: "other_allowances",

  // Time
  hoursworked: "hours_worked",
  hours: "hours_worked",
  totalhours: "hours_worked",
  total_hours: "hours_worked",
  daysworked: "days_worked",
  days: "days_worked",
  workingdays: "days_worked",

  // Statutory deductions / payments
  pf: "pf_deducted",
  pfdeducted: "pf_deducted",
  pfcontribution: "pf_deducted",
  providentfund: "pf_deducted",
  esi: "esi_deducted",
  esideducted: "esi_deducted",
  esic: "esi_deducted",
  tds: "tds_deducted",
  tdsdeducted: "tds_deducted",
  incometax: "tds_deducted",
  gratuity: "gratuity_paid",
  gratuitypaid: "gratuity_paid",
  bonus: "bonus_paid",
  bonuspaid: "bonus_paid",

  // Metadata
  designation: "designation",
  jobtitle: "designation",
  position: "designation",
  role: "designation",
  dateofjoining: "date_of_joining",
  doj: "date_of_joining",
  joiningdate: "date_of_joining",
  paytype: "pay_type",
  classification: "classification",
  employeetype: "classification",
  employee_type: "classification",
  category: "classification",
};

export function normalizeColumnName(column: string): string {
  // Convert camelCase to snake_case, strip specials, and map synonyms.
  let normalized = column
    .replace(/([A-Z])/g, "_$1")
    .toLowerCase()
    .trim();

  normalized = normalized.replace(/^_/, "");
  normalized = normalized.replace(/[\s\-\.]+/g, "_");
  normalized = normalized.replace(/_+/g, "_");

  return COLUMN_SYNONYMS[normalized] || normalized;
}

function emptyDataIssues(): NonNullable<ParsedCSVResult["dataIssues"]> {
  return {
    negativePayRows: [],
    missingNameRows: [],
    invalidHoursRows: [],
    missingHourlyRateRows: [],
    partialRows: [],
    anomalies: [],
    suggestedCalculations: [],
  };
}

export function parseCSVFromString(
  csvContent: string,
  strict: boolean = false,
): ParsedCSVResult {
  const results = Papa.parse(csvContent, {
    header: true,
    skipEmptyLines: true,
    dynamicTyping: true,
  });

  if (!results.data || results.data.length === 0) {
    return {
      success: false,
      data: [],
      errors: ["CSV file is empty or contains no valid data rows"],
      totalRows: 0,
      suggestedMappings: {},
      dataIssues: emptyDataIssues(),
      warnings: [],
    };
  }

  const validation = validateCSVStructure(results.data);
  const hasSuggestions = Object.keys(validation.suggestedMappings ?? {}).length > 0;

  if (!validation.isValid) {
    return {
      success: false,
      data: [],
      errors: validation.errors,
      totalRows: results.data.length,
      suggestedMappings: validation.suggestedMappings ?? {},
      dataIssues: emptyDataIssues(),
      warnings: hasSuggestions
        ? [...(validation.warnings ?? []), "Apply suggested mappings to proceed with parsing"]
        : validation.warnings,
    };
  }

  try {
    const { records, dataIssues, warnings: transformWarnings } =
      transformToEmployeeRecords(results.data);
    const combinedWarnings = [
      ...(validation.warnings ?? []),
      ...(transformWarnings ?? []),
    ];
    const allSkipped = records.length === 0 && results.data.length > 0;
    const warningsWithSkipped = allSkipped
      ? [...combinedWarnings, "All rows were skipped due to invalid data"]
      : combinedWarnings;

    if (strict && warningsWithSkipped.length > 0) {
      return {
        success: false,
        data: [],
        errors: warningsWithSkipped,
        totalRows: results.data.length,
        suggestedMappings: validation.suggestedMappings ?? {},
        dataIssues,
        warnings: [],
      };
    }

    if (strict && records.length === 0) {
      return {
        success: false,
        data: [],
        errors: ["No valid employee records found"],
        totalRows: results.data.length,
        suggestedMappings: validation.suggestedMappings ?? {},
        dataIssues,
        warnings: [],
      };
    }

    return {
      success: records.length > 0,
      data: records,
      errors: allSkipped
        ? ["No valid employee records after parsing. Check data quality or apply mappings."]
        : [],
      totalRows: records.length,
      suggestedMappings: validation.suggestedMappings ?? {},
      dataIssues,
      warnings: warningsWithSkipped,
    };
  } catch (error) {
    return {
      success: false,
      data: [],
      errors: [
        error instanceof Error ? error.message : "Failed to transform CSV data",
      ],
      totalRows: results.data.length,
      suggestedMappings: validation.suggestedMappings ?? {},
      dataIssues: emptyDataIssues(),
      warnings: validation.warnings,
    };
  }
}

export function parseCSV(
  file: File,
  strict: boolean = false,
): Promise<ParsedCSVResult> {
  return new Promise((resolve) => {
    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      dynamicTyping: true,
      complete: (results) => {
        if (!results.data || results.data.length === 0) {
          resolve({
            success: false,
            data: [],
            errors: ["CSV file is empty or contains no valid data rows"],
            totalRows: 0,
            suggestedMappings: {},
            dataIssues: emptyDataIssues(),
            warnings: [],
          });
          return;
        }

        const validation = validateCSVStructure(results.data);
        const hasSuggestions =
          Object.keys(validation.suggestedMappings ?? {}).length > 0;

        if (!validation.isValid) {
          resolve({
            success: false,
            data: [],
            errors: validation.errors,
            totalRows: results.data.length,
            suggestedMappings: validation.suggestedMappings ?? {},
            dataIssues: emptyDataIssues(),
            warnings: hasSuggestions
              ? [...(validation.warnings ?? []), "Apply suggested mappings to proceed with parsing"]
              : validation.warnings,
          });
          return;
        }

        try {
          const { records, dataIssues, warnings: transformWarnings } =
            transformToEmployeeRecords(results.data);
          const combinedWarnings = [
            ...(validation.warnings ?? []),
            ...(transformWarnings ?? []),
          ];
          const allSkipped = records.length === 0 && results.data.length > 0;
          const warningsWithSkipped = allSkipped
            ? [...combinedWarnings, "All rows were skipped due to invalid data"]
            : combinedWarnings;

          if (strict && warningsWithSkipped.length > 0) {
            resolve({
              success: false,
              data: [],
              errors: warningsWithSkipped,
              totalRows: results.data.length,
              suggestedMappings: validation.suggestedMappings ?? {},
              dataIssues,
              warnings: [],
            });
            return;
          }

          if (strict && records.length === 0) {
            resolve({
              success: false,
              data: [],
              errors: ["No valid employee records found"],
              totalRows: results.data.length,
              suggestedMappings: validation.suggestedMappings ?? {},
              dataIssues,
              warnings: [],
            });
            return;
          }

          resolve({
            success: records.length > 0,
            data: records,
            errors: allSkipped
              ? ["No valid employee records after parsing. Check data quality or apply mappings."]
              : [],
            totalRows: records.length,
            suggestedMappings: validation.suggestedMappings ?? {},
            dataIssues,
            warnings: warningsWithSkipped,
          });
        } catch (error) {
          resolve({
            success: false,
            data: [],
            errors: [
              error instanceof Error ? error.message : "Failed to transform CSV data",
            ],
            totalRows: results.data.length,
            suggestedMappings: validation.suggestedMappings ?? {},
            dataIssues: emptyDataIssues(),
            warnings: validation.warnings,
          });
        }
      },
      error: (error) => {
        resolve({
          success: false,
          data: [],
          errors: [`CSV parsing failed: ${error.message}`],
          totalRows: 0,
          suggestedMappings: {},
          dataIssues: emptyDataIssues(),
          warnings: [],
        });
      },
    });
  });
}

export function validateCSVStructure(data: any[]): ValidationResult & {
  suggestedMappings: Record<string, string>;
  warnings: string[];
} {
  const errors: string[] = [];
  const warnings: string[] = [];
  const missingColumns: string[] = [];
  const suggestedMappings: Record<string, string> = {};

  if (!data || data.length === 0) {
    return {
      isValid: false,
      missingColumns: [],
      errors: ["No data rows found in CSV"],
      suggestedMappings,
      warnings,
    };
  }

  const firstRow = data[0];
  const columnNames = Object.keys(firstRow).map(normalizeColumnName);

  for (const required of REQUIRED_COLUMNS) {
    const normalizedRequired = normalizeColumnName(required);
    if (!columnNames.includes(normalizedRequired)) {
      missingColumns.push(required);
      for (const col of Object.keys(firstRow)) {
        const normalized = normalizeColumnName(col);
        if (
          normalized.includes(normalizedRequired) ||
          normalizedRequired.includes(normalized)
        ) {
          suggestedMappings[col] = required;
        }
      }
    }
  }

  const hasPay = REQUIRED_ONE_OF.some((field) =>
    columnNames.includes(normalizeColumnName(field)),
  );
  if (!hasPay) {
    for (const col of Object.keys(firstRow)) {
      const normalized = normalizeColumnName(col);
      if (
        normalized.includes("pay") ||
        normalized.includes("salary") ||
        normalized.includes("basic") ||
        normalized.includes("wage")
      ) {
        suggestedMappings[col] = "gross_pay";
      }
    }
    missingColumns.push("gross_pay (or basic_wage)");
  }

  if (!columnNames.includes("state")) {
    warnings.push("No State column found; state-specific minimum wage checks are limited.");
  }
  for (const deduction of ["pf_deducted", "esi_deducted", "tds_deducted"]) {
    if (!columnNames.includes(deduction)) {
      warnings.push(
        `No ${deduction} column found; statutory contribution checks may be limited.`,
      );
    }
  }

  const hasSuggestions = Object.keys(suggestedMappings).length > 0;
  if (missingColumns.length > 0 && !hasSuggestions) {
    errors.push(`Missing required columns: ${missingColumns.join(", ")}`);
  }

  return {
    isValid: errors.length === 0,
    missingColumns,
    errors,
    suggestedMappings,
    warnings,
  };
}

function toNumber(value: unknown): number | null {
  if (value === undefined || value === null || String(value).trim() === "") {
    return null;
  }
  // Currency values may contain commas or a ₹ symbol.
  const cleaned = String(value).replace(/[₹,\s]/g, "");
  const parsed = Number(cleaned);
  return Number.isNaN(parsed) ? null : parsed;
}

function assignNumber(
  record: EmployeeRecord,
  row: Record<string, any>,
  field: keyof EmployeeRecord,
): boolean {
  const parsed = toNumber(row[field as string]);
  if (parsed === null) return false;
  (record as any)[field] = parsed;
  return true;
}

export function transformToEmployeeRecords(data: any[]): {
  records: EmployeeRecord[];
  dataIssues: NonNullable<ParsedCSVResult["dataIssues"]>;
  warnings: string[];
} {
  const records: EmployeeRecord[] = [];
  const dataIssues = emptyDataIssues();
  const warnings: string[] = [];

  for (let index = 0; index < data.length; index++) {
    const row = data[index] as Record<string, any>;
    const normalizedRow: Record<string, any> = {};
    const raw: Record<string, string> = {};

    for (const [key, value] of Object.entries(row)) {
      const normalized = normalizeColumnName(key);
      normalizedRow[normalized] = value;
      raw[key] = value === undefined || value === null ? "" : String(value);
    }

    const hasAnyValue = Object.values(normalizedRow).some((value) => {
      if (value === null || value === undefined) return false;
      return String(value).trim() !== "";
    });
    if (!hasAnyValue) continue; // skip fully empty rows

    let usedDefault = false;
    const record: EmployeeRecord = {
      employee_name: String(normalizedRow.employee_name ?? "").trim(),
      raw,
    };

    if (!record.employee_name) {
      dataIssues.missingNameRows.push(index + 1);
      usedDefault = true;
    }

    if (normalizedRow.employee_id !== undefined && normalizedRow.employee_id !== null) {
      record.employee_id = String(normalizedRow.employee_id).trim();
    }
    if (normalizedRow.state) record.state = String(normalizedRow.state).trim();
    if (normalizedRow.city) record.city = String(normalizedRow.city).trim();
    if (normalizedRow.designation) {
      record.designation = String(normalizedRow.designation).trim();
    }
    if (normalizedRow.date_of_joining) {
      record.date_of_joining = String(normalizedRow.date_of_joining).trim();
    }
    if (normalizedRow.classification) {
      record.classification = String(normalizedRow.classification).trim();
    }
    if (normalizedRow.pay_type) {
      record.pay_type = String(normalizedRow.pay_type).trim().toLowerCase();
    }

    const numberFields: Array<keyof EmployeeRecord> = [
      "gross_pay",
      "basic_wage",
      "dearness_allowance",
      "house_rent_allowance",
      "other_allowances",
      "hours_worked",
      "days_worked",
      "pf_deducted",
      "esi_deducted",
      "tds_deducted",
      "gratuity_paid",
      "bonus_paid",
    ];
    for (const field of numberFields) {
      if (!assignNumber(record, normalizedRow, field) && row[field as string] !== undefined) {
        dataIssues.anomalies.push(`Row ${index + 1}: Invalid ${field} value`);
        usedDefault = true;
      }
    }

    if (record.gross_pay !== undefined && record.gross_pay < 0) {
      dataIssues.negativePayRows.push(index + 1);
      record.gross_pay = 0;
      usedDefault = true;
    }
    if (
      record.hours_worked === undefined ||
      Number.isNaN(record.hours_worked) ||
      record.hours_worked < 0
    ) {
      dataIssues.invalidHoursRows.push(index + 1);
      record.hours_worked = 0;
      usedDefault = true;
    }

    // Fill gross pay from basic wage when possible, so the engine can still run.
    if (
      record.gross_pay === undefined &&
      record.basic_wage !== undefined &&
      record.basic_wage > 0
    ) {
      const components =
        (record.basic_wage || 0) +
        (record.dearness_allowance || 0) +
        (record.house_rent_allowance || 0) +
        (record.other_allowances || 0);
      record.gross_pay = components > 0 ? components : record.basic_wage;
      dataIssues.suggestedCalculations.push({
        rowIndex: index + 1,
        field: "gross_pay",
        suggested: record.gross_pay,
        derivation: "basic_wage + DA + HRA + other allowances",
      });
    }

    // Preserve any other provider-specific columns for audit/debug.
    const known = new Set<string>([
      "employee_name",
      "employee_id",
      "state",
      "city",
      "gross_pay",
      "basic_wage",
      "dearness_allowance",
      "house_rent_allowance",
      "other_allowances",
      "hours_worked",
      "days_worked",
      "pf_deducted",
      "esi_deducted",
      "tds_deducted",
      "gratuity_paid",
      "bonus_paid",
      "designation",
      "date_of_joining",
      "pay_type",
      "classification",
    ]);
    for (const [key, value] of Object.entries(normalizedRow)) {
      if (!known.has(key)) (record as any)[key] = value;
    }

    if (usedDefault) dataIssues.partialRows.push(index + 1);
    records.push(record);
  }

  const totalRows = data.length || 1;
  if (dataIssues.missingNameRows.length > totalRows * 0.5) {
    warnings.push(`${dataIssues.missingNameRows.length} rows have missing employee names`);
  }
  if (dataIssues.invalidHoursRows.length > totalRows * 0.3) {
    warnings.push(`${dataIssues.invalidHoursRows.length} rows have invalid hours_worked values`);
  }
  if (dataIssues.negativePayRows.length > 0) {
    warnings.push(
      `${dataIssues.negativePayRows.length} rows have negative gross_pay values (clamped to 0)`,
    );
  }

  return { records, dataIssues, warnings };
}

/**
 * Apply column mappings to a CSV file by renaming headers.
 * Creates a new File object with remapped column names.
 */
export async function applyColumnMappings(
  file: File,
  mappings: Record<string, string>,
): Promise<File> {
  if (Object.keys(mappings).length === 0) return file;

  const text = await file.text();

  return new Promise((resolve, reject) => {
    Papa.parse(text, {
      header: true,
      skipEmptyLines: true,
      dynamicTyping: false,
      complete: (results) => {
        if (!results.data || results.data.length === 0) {
          reject(new Error("CSV file is empty"));
          return;
        }

        const originalHeaders = results.meta.fields || [];
        const headerMapping: Record<string, string> = {};
        const usedHeaders = new Set<string>();

        for (const originalHeader of originalHeaders) {
          let newHeader = mappings[originalHeader] || originalHeader;
          if (usedHeaders.has(newHeader)) {
            let suffix = 2;
            while (usedHeaders.has(`${newHeader}_${suffix}`)) suffix++;
            newHeader = `${newHeader}_${suffix}`;
          }
          usedHeaders.add(newHeader);
          headerMapping[originalHeader] = newHeader;
        }

        const remappedData = results.data.map((row: any) => {
          const newRow: Record<string, any> = {};
          for (const [oldHeader, value] of Object.entries(row)) {
            newRow[headerMapping[oldHeader] || oldHeader] = value;
          }
          return newRow;
        });

        resolve(new File([Papa.unparse(remappedData)], file.name, {
          type: "text/csv",
        }));
      },
      error: (error: Error) => reject(new Error(`Failed to parse CSV: ${error.message}`)),
    });
  });
}
