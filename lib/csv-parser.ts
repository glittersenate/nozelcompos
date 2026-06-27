import Papa from "papaparse";

export interface EmployeeRecord {
  name?: string;
  location?: string;
  // Tier 1 new fields (optional)
  split_shift?: boolean;
  split_shift_premium?: number;
  shift_start_time?: string;
  shift_end_time?: string;
  paystub_provided?: boolean;
  paystub_fields?: Record<string, any>;
  deductions?: Array<{ type: string; amount: number }>;
  tip_pool_participants?: string[];
  tips_received?: number;
  meal_breaks_taken?: number;
  scheduled_breaks?: number;
  auto_deduct_breaks?: boolean;

  // Tier 1 additional fields
  scheduled_hours?: number;
  actual_hours_worked?: number;
  on_call_hours?: number;
  on_call_pay?: number;
  spread_of_hours_pay?: number;
  call_in_shift?: boolean;
  termination_date?: string;
  final_payment_date?: string;
  termination_type?: "fired" | "quit";
  pay_frequency?: "weekly" | "bi-weekly" | "semi-monthly" | "monthly";
  uniform_cost?: number;
  equipment_cost?: number;
  tipped_hours?: number;
  non_tipped_hours?: number;
  tip_credit_rate?: number;
  tip_credit_notice_provided?: boolean;
  aww_agreement_signed?: boolean;
  overtime_method?: "standard" | "fluctuating_workweek";
  fww_agreement_signed?: boolean;
  meal_break_start_time?: string;
  loan_repayment?: number;
  cash_advance_deduction?: number;
  loan_interest_rate?: number;

  // Tier 2 fields
  sick_leave_accrued?: number;
  sick_leave_used?: number;
  sick_leave_denied?: number;
  sick_leave_retaliation?: boolean;
  agricultural_worker?: boolean;
  domestic_worker?: boolean;
  live_in_domestic?: boolean;
  domestic_worker_agreement?: boolean;
  minor_employee?: boolean;
  age?: number;
  school_week?: boolean;
  hazardous_occupation?: boolean;
  work_permit?: boolean;
  shift_differential_hours?: number;
  shift_differential_rate?: number;
  shift_differential_pay?: number;
  work_states?: string[];
  california_overtime_applied?: boolean;
  city?: string;
  county?: string;
  time_record_discrepancy?: boolean;
  rounded_time?: boolean;
  rounding_pattern?: "always_down" | "always_up" | "neutral";
  rounding_interval?: number;
  estimated_time_theft_amount?: number;
  accrued_vacation_hours?: number;
  vacation_payout_hours?: number;
  vacation_payout_policy_requires_payout?: boolean;
  bereavement_leave_requested?: boolean;
  bereavement_leave_denied?: boolean;
  family_leave_denied?: boolean;
  fmla_eligible?: boolean;
  leave_retaliation?: boolean;

  hours_worked?: number;
  gross_pay?: number;
  hourly_rate?: number;
  salary?: number;
  classification?: string;
  industry?: string;
  region?: string; // For state-specific regions (e.g., NYC, Long Island, Rest of State)
  work_schedule?: string[]; // Array of dates worked (e.g., ["2024-01-01", "2024-01-02", ...])
  job_title?: string; // Employee's job title for exempt classification duties test
  pay_type?: "hourly" | "salary" | "piece_rate" | "commission";
  rest_break_pay?: number; // CA piece-rate: separate paid rest break compensation
  paga_exposure?: number;
  wage_order?: number;
  hazardous_exposure?: boolean;
  hazard_pay?: number;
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
    missingHourlyRateRows: number[]; // row numbers with missing or invalid hourly_rate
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

const REQUIRED_COLUMNS = ["name", "location", "hours_worked", "gross_pay"];
const REQUIRED_ONE_OF = ["hourly_rate", "salary"];

// Synonym mapping for common header variants → canonical fields
const COLUMN_SYNONYMS: Record<string, string> = {
  // Name variations
  employeename: "name",
  employee_name: "name",
  fullname: "name",
  full_name: "name",
  workername: "name",
  worker_name: "name",

  // Location variations
  state: "state",
  city: "city",
  location: "location",
  worklocation: "location",
  work_location: "location",

  // Hours variations
  hoursworked: "hours_worked",
  hours: "hours_worked",
  totalhours: "hours_worked",
  total_hours: "hours_worked",

  // Pay variations
  grosspay: "gross_pay",
  gross: "gross_pay",
  totalpay: "gross_pay",
  total_pay: "gross_pay",
  wages: "gross_pay",

  // Rate variations
  hourlyrate: "hourly_rate",
  rate: "hourly_rate",
  wagerate: "hourly_rate",
  wage_rate: "hourly_rate",

  // Salary variations
  salaryamount: "salary",
  annualsalary: "salary",
  annual_salary: "salary",
  yearlysalary: "salary",

  // Classification variations
  employeetype: "classification",
  employee_type: "classification",
  exemptstatus: "classification",
  exempt_status: "classification",
};

export function normalizeColumnName(column: string): string {
  // Convert camelCase to snake_case, strip specials, and map synonyms
  let normalized = column
    .replace(/([A-Z])/g, "_$1")
    .toLowerCase()
    .trim();

  normalized = normalized.replace(/^_/, "");
  normalized = normalized.replace(/[\s\-\.]+/g, "_");
  normalized = normalized.replace(/_+/g, "_");

  return COLUMN_SYNONYMS[normalized] || normalized;
}

function combineLocationFields(data: any[]): any[] {
  if (!data || data.length === 0) return data;
  const firstRow = data[0];
  const normalizedKeys = Object.keys(firstRow).map(normalizeColumnName);

  const hasLocation = normalizedKeys.includes("location");
  const hasState = normalizedKeys.includes("state");
  const hasCity = normalizedKeys.includes("city");

  if (hasLocation) return data;

  if (hasState || hasCity) {
    return data.map((row) => {
      const normalizedRow: Record<string, any> = {};
      let state = "";
      let city = "";

      for (const [key, value] of Object.entries(row)) {
        const normalized = normalizeColumnName(key);
        normalizedRow[key] = value;
        if (normalized === "state") state = String(value ?? "").trim();
        if (normalized === "city") city = String(value ?? "").trim();
      }

      if (state || city) {
        normalizedRow["location"] =
          state && city ? `${state}, ${city}` : state || city;
      }
      return normalizedRow;
    });
  }

  return data;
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
      dataIssues: {
        negativePayRows: [],
        missingNameRows: [],
        invalidHoursRows: [],
        missingHourlyRateRows: [],
        partialRows: [],
        anomalies: [],
        suggestedCalculations: [],
      },
      warnings: [],
    };
  }

  const processedData = combineLocationFields(results.data);
  const validation = validateCSVStructure(processedData);
  const hasSuggestions =
    Object.keys(validation.suggestedMappings ?? {}).length > 0;

  // If we have suggestions but validation failed, return error until mappings are applied
  if (!validation.isValid) {
    return {
      success: false,
      data: [],
      errors: validation.errors,
      totalRows: results.data.length,
      suggestedMappings: validation.suggestedMappings ?? {},
      dataIssues: {
        negativePayRows: [],
        missingNameRows: [],
        invalidHoursRows: [],
        missingHourlyRateRows: [],
        partialRows: [],
        anomalies: [],
        suggestedCalculations: [],
      },
      warnings: hasSuggestions
        ? [
            ...(validation.warnings ?? []),
            "Apply suggested mappings to proceed with parsing",
          ]
        : validation.warnings,
    };
  }

  try {
    const {
      records: employeeRecords,
      dataIssues,
      warnings: transformWarnings,
    } = transformToEmployeeRecords(processedData);

    const combinedWarnings = [
      ...(validation.warnings ?? []),
      ...(transformWarnings ?? []),
    ];

    // Warn if all rows were skipped
    const allSkipped = employeeRecords.length === 0 && results.data.length > 0;
    const warningsWithSkipped = allSkipped
      ? [...combinedWarnings, "All rows were skipped due to invalid data"]
      : combinedWarnings;

    // In strict mode, treat warnings as errors
    if (strict && warningsWithSkipped && warningsWithSkipped.length > 0) {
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

    // In strict mode, require valid data
    if (strict && employeeRecords.length === 0) {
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
      success: employeeRecords.length > 0,
      data: employeeRecords,
      errors: allSkipped
        ? [
            "No valid employee records after parsing. Check data quality or apply mappings.",
          ]
        : [],
      totalRows: employeeRecords.length,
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
      dataIssues: {
        negativePayRows: [],
        missingNameRows: [],
        invalidHoursRows: [],
        missingHourlyRateRows: [],
        partialRows: [],
        anomalies: [],
        suggestedCalculations: [],
      },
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
            dataIssues: {
              negativePayRows: [],
              missingNameRows: [],
              invalidHoursRows: [],
              missingHourlyRateRows: [],
              partialRows: [],
              anomalies: [],
              suggestedCalculations: [],
            },
            warnings: [],
          });
          return;
        }

        const processedData = combineLocationFields(results.data);
        const validation = validateCSVStructure(processedData);
        const hasSuggestions =
          Object.keys(validation.suggestedMappings ?? {}).length > 0;

        // If we have suggestions but validation failed, return error until mappings are applied
        if (!validation.isValid) {
          resolve({
            success: false,
            data: [],
            errors: validation.errors,
            totalRows: results.data.length,
            suggestedMappings: validation.suggestedMappings ?? {},
            dataIssues: {
              negativePayRows: [],
              missingNameRows: [],
              invalidHoursRows: [],
              missingHourlyRateRows: [],
              partialRows: [],
              anomalies: [],
              suggestedCalculations: [],
            },
            warnings: hasSuggestions
              ? [
                  ...(validation.warnings ?? []),
                  "Apply suggested mappings to proceed with parsing",
                ]
              : validation.warnings,
          });
          return;
        }

        try {
          const {
            records: employeeRecords,
            dataIssues,
            warnings: transformWarnings,
          } = transformToEmployeeRecords(processedData);

          const combinedWarnings = [
            ...(validation.warnings ?? []),
            ...(transformWarnings ?? []),
          ];

          // Warn if all rows were skipped
          const allSkipped =
            employeeRecords.length === 0 && results.data.length > 0;
          const warningsWithSkipped = allSkipped
            ? [...combinedWarnings, "All rows were skipped due to invalid data"]
            : combinedWarnings;

          // In strict mode, treat warnings as errors
          if (strict && warningsWithSkipped && warningsWithSkipped.length > 0) {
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

          // In strict mode, require valid data
          if (strict && employeeRecords.length === 0) {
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
            success: employeeRecords.length > 0,
            data: employeeRecords,
            errors: allSkipped
              ? [
                  "No valid employee records after parsing. Check data quality or apply mappings.",
                ]
              : [],
            totalRows: employeeRecords.length,
            suggestedMappings: validation.suggestedMappings ?? {},
            dataIssues,
            warnings: warningsWithSkipped,
          });
        } catch (error) {
          resolve({
            success: false,
            data: [],
            errors: [
              error instanceof Error
                ? error.message
                : "Failed to transform CSV data",
            ],
            totalRows: results.data.length,
            suggestedMappings: validation.suggestedMappings ?? {},
            dataIssues: {
              negativePayRows: [],
              missingNameRows: [],
              invalidHoursRows: [],
              missingHourlyRateRows: [],
              partialRows: [],
              anomalies: [],
              suggestedCalculations: [],
            },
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
          dataIssues: {
            negativePayRows: [],
            missingNameRows: [],
            invalidHoursRows: [],
            missingHourlyRateRows: [],
            partialRows: [],
            anomalies: [],
            suggestedCalculations: [],
          },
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
    if (!columnNames.includes(normalizeColumnName(required))) {
      missingColumns.push(required);
      const originalColumns = Object.keys(firstRow);
      for (const col of originalColumns) {
        const normalized = normalizeColumnName(col);
        if (
          normalized.includes(required.replace("_", "")) ||
          required.includes(normalized)
        ) {
          suggestedMappings[col] = required;
        }
      }
    }
  }

  const hasHourlyRate = columnNames.includes("hourly_rate");
  const hasSalary = columnNames.includes("salary");
  const hasPayType = columnNames.includes("pay_type");
  if (!hasHourlyRate && !hasSalary && !hasPayType) {
    warnings.push(
      "No pay structure fields found (hourly_rate, salary, or pay_type). Analysis may be limited.",
    );
  }

  // Allow partial parsing if we have suggestions, even with missing columns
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

export function transformToEmployeeRecords(data: any[]): {
  records: EmployeeRecord[];
  dataIssues: ParsedCSVResult["dataIssues"];
  warnings: string[];
} {
  const records: EmployeeRecord[] = [];
  const dataIssues: ParsedCSVResult["dataIssues"] = {
    negativePayRows: [],
    missingNameRows: [],
    invalidHoursRows: [],
    missingHourlyRateRows: [],
    partialRows: [],
    anomalies: [],
    suggestedCalculations: [],
  };
  const warnings: string[] = [];

  const processedData = data;

  for (let index = 0; index < processedData.length; index++) {
    const row = processedData[index];
    const normalizedRow: Record<string, any> = {};

    for (const [key, value] of Object.entries(row)) {
      normalizedRow[normalizeColumnName(key)] = value;
    }

    const hasAnyValue = Object.values(normalizedRow).some((value) => {
      if (value === null || value === undefined) return false;
      const str = String(value).trim();
      return str !== "";
    });
    if (!hasAnyValue) {
      continue; // skip fully empty rows
    }

    let usedDefault = false;
    const record: EmployeeRecord = {};

    const nameRaw = String(normalizedRow.name ?? "").trim();
    if (!nameRaw) {
      dataIssues.missingNameRows.push(index + 1);
      // Don't fill in defaults - let AI correction handle it
      record.name = "";
      usedDefault = true;
    } else {
      record.name = nameRaw;
    }

    const locationRaw = String(normalizedRow.location ?? "").trim();
    if (!locationRaw) {
      // Don't fill in defaults - let AI correction handle it
      record.location = "";
      usedDefault = true;
    } else {
      record.location = locationRaw;
    }

    const hoursRaw = Number(normalizedRow.hours_worked);
    if (isNaN(hoursRaw) || hoursRaw < 0) {
      dataIssues.invalidHoursRows.push(index + 1);
      record.hours_worked = Math.max(0, isNaN(hoursRaw) ? 0 : hoursRaw);
      usedDefault = true;
    } else {
      record.hours_worked = hoursRaw;
    }

    const grossRaw = Number(normalizedRow.gross_pay);
    if (isNaN(grossRaw)) {
      dataIssues.anomalies.push(`Row ${index + 1}: Invalid gross_pay value`);
      record.gross_pay = 0;
      usedDefault = true;
    } else if (grossRaw < 0) {
      dataIssues.negativePayRows.push(index + 1);
      record.gross_pay = 0;
      usedDefault = true;
    } else {
      record.gross_pay = grossRaw;
    }

    const hourlyRateRaw = normalizedRow.hourly_rate;
    if (
      hourlyRateRaw === undefined ||
      hourlyRateRaw === null ||
      String(hourlyRateRaw).trim() === ""
    ) {
      // Missing hourly_rate - flag but don't fill default yet
      dataIssues.missingHourlyRateRows.push(index + 1);
      if (
        record.gross_pay !== undefined &&
        record.gross_pay > 0 &&
        record.hours_worked !== undefined &&
        record.hours_worked > 0
      ) {
        dataIssues.suggestedCalculations.push({
          rowIndex: index + 1,
          field: "hourly_rate",
          suggested: record.gross_pay / record.hours_worked,
          derivation: "gross_pay / hours_worked",
        });
      }
      usedDefault = true;
    } else {
      const hourly_rate = Number(hourlyRateRaw);
      if (!isNaN(hourly_rate) && hourly_rate > 0) {
        record.hourly_rate = hourly_rate;
      } else if (isNaN(hourly_rate) || hourly_rate <= 0) {
        // Invalid hourly_rate
        dataIssues.missingHourlyRateRows.push(index + 1);
        if (
          record.gross_pay !== undefined &&
          record.gross_pay > 0 &&
          record.hours_worked !== undefined &&
          record.hours_worked > 0
        ) {
          dataIssues.suggestedCalculations.push({
            rowIndex: index + 1,
            field: "hourly_rate",
            suggested: record.gross_pay / record.hours_worked,
            derivation: "gross_pay / hours_worked",
          });
        }
        usedDefault = true;
      }
    }

    if (normalizedRow.salary !== undefined && normalizedRow.salary !== null) {
      const salary = Number(normalizedRow.salary);
      if (!isNaN(salary) && salary > 0) {
        record.salary = salary;
      }
    }

    if (normalizedRow.classification) {
      record.classification = String(normalizedRow.classification).trim();
    }

    if (normalizedRow.industry) {
      record.industry = String(normalizedRow.industry).trim();
    }

    if (normalizedRow.region) {
      record.region = String(normalizedRow.region).trim();
    }

    if (normalizedRow.job_title) {
      record.job_title = String(normalizedRow.job_title).trim();
    }

    if (normalizedRow.pay_type) {
      const rawType = String(normalizedRow.pay_type).toLowerCase().trim();
      const normalizedType = rawType.replace(/[-\s]+/g, "_");
      if (
        ["hourly", "salary", "piece_rate", "commission"].includes(
          normalizedType,
        )
      ) {
        record.pay_type = normalizedType as any;
      } else if (
        normalizedType.includes("piece") ||
        normalizedType.includes("piecerate")
      ) {
        record.pay_type = "piece_rate";
      } else if (normalizedType.includes("commiss")) {
        record.pay_type = "commission";
      } else if (normalizedType.includes("hour") || normalizedType === "wage") {
        record.pay_type = "hourly";
      } else if (normalizedType.includes("sal")) {
        record.pay_type = "salary";
      }
    }

    if (
      normalizedRow.rest_break_pay !== undefined &&
      normalizedRow.rest_break_pay !== null
    ) {
      const restBreakPay = Number(normalizedRow.rest_break_pay);
      if (!isNaN(restBreakPay) && restBreakPay >= 0) {
        record.rest_break_pay = restBreakPay;
      }
    }

    if (normalizedRow.work_schedule) {
      try {
        let scheduleData = normalizedRow.work_schedule;
        if (typeof scheduleData === "string") {
          scheduleData = scheduleData.trim();
          if (scheduleData.startsWith("[")) {
            scheduleData = JSON.parse(scheduleData);
          } else {
            scheduleData = scheduleData.split(",").map((d: string) => d.trim());
          }
        }
        if (Array.isArray(scheduleData)) {
          const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
          const validDates = scheduleData.filter(
            (date: string) =>
              typeof date === "string" && dateRegex.test(date.trim()),
          );
          if (validDates.length > 0) {
            record.work_schedule = validDates.map((d: string) => d.trim());
          }
        }
      } catch (e) {
        // Skip invalid work_schedule
      }
    }

    for (const [key, value] of Object.entries(normalizedRow)) {
      if (
        ![
          "name",
          "location",
          "hours_worked",
          "gross_pay",
          "hourly_rate",
          "salary",
          "classification",
          "industry",
          "region",
          "work_schedule",
          "job_title",
          "pay_type",
          "rest_break_pay",
        ].includes(key)
      ) {
        (record as any)[key] = value;
      }
    }

    if (usedDefault) {
      dataIssues.partialRows.push(index + 1);
    }

    records.push(record);
  }

  const totalRows = processedData.length || 1; // prevent division by zero
  if (dataIssues.missingNameRows.length > totalRows * 0.5) {
    warnings.push(
      `${dataIssues.missingNameRows.length} rows have missing employee names`,
    );
  }
  if (dataIssues.invalidHoursRows.length > totalRows * 0.3) {
    warnings.push(
      `${dataIssues.invalidHoursRows.length} rows have invalid hours_worked values`,
    );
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
 *
 * @param file - Original CSV file
 * @param mappings - Record mapping original column names to canonical field names
 * @returns Promise resolving to new File with remapped headers
 *
 * @example
 * const mappings = { "EmployeeName": "name", "HoursWorked": "hours_worked" };
 * const remappedFile = await applyColumnMappings(file, mappings);
 */
export async function applyColumnMappings(
  file: File,
  mappings: Record<string, string>,
): Promise<File> {
  // Handle empty mappings - return original file
  if (Object.keys(mappings).length === 0) {
    return file;
  }

  // Read file content
  const text = await file.text();

  return new Promise((resolve, reject) => {
    Papa.parse(text, {
      header: true,
      skipEmptyLines: true,
      dynamicTyping: false, // Keep as strings to preserve original values
      complete: (results) => {
        if (!results.data || results.data.length === 0) {
          reject(new Error("CSV file is empty"));
          return;
        }

        // Transform headers based on mappings
        const originalHeaders = results.meta.fields || [];
        const headerMapping: Record<string, string> = {};
        const usedHeaders = new Set<string>();

        for (const originalHeader of originalHeaders) {
          let newHeader = mappings[originalHeader] || originalHeader;

          // Handle duplicate column names by appending suffix
          if (usedHeaders.has(newHeader)) {
            let suffix = 2;
            while (usedHeaders.has(`${newHeader}_${suffix}`)) {
              suffix++;
            }
            newHeader = `${newHeader}_${suffix}`;
          }

          usedHeaders.add(newHeader);
          headerMapping[originalHeader] = newHeader;
        }

        // Transform data rows with new headers
        const remappedData = results.data.map((row: any) => {
          const newRow: Record<string, any> = {};
          for (const [oldHeader, value] of Object.entries(row)) {
            const newHeader = headerMapping[oldHeader] || oldHeader;
            newRow[newHeader] = value;
          }
          return newRow;
        });

        // Generate CSV string with new headers
        const csvString = Papa.unparse(remappedData);

        // Create new File object
        const newFile = new File([csvString], file.name, {
          type: "text/csv",
        });

        resolve(newFile);
      },
      error: (error: Error) => {
        reject(new Error(`Failed to parse CSV: ${error.message}`));
      },
    });
  });
}
