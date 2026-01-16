import Papa from "papaparse";

export interface EmployeeRecord {
  name: string;
  location: string;
  hours_worked: number;
  gross_pay: number;
  hourly_rate?: number;
  salary?: number;
  classification?: string;
  industry?: string;
  region?: string; // For state-specific regions (e.g., NYC, Long Island, Rest of State)
  work_schedule?: string[]; // Array of dates worked (e.g., ["2024-01-01", "2024-01-02", ...])
  job_title?: string; // Employee's job title for exempt classification duties test
  pay_type?: "hourly" | "salary" | "piece_rate" | "commission";
  rest_break_pay?: number; // CA piece-rate: separate paid rest break compensation
  [key: string]: any;
}

export interface ParsedCSVResult {
  success: boolean;
  data: EmployeeRecord[];
  errors: string[];
  totalRows: number;
}

export interface ValidationResult {
  isValid: boolean;
  missingColumns: string[];
  errors: string[];
}

const REQUIRED_COLUMNS = ["name", "location", "hours_worked", "gross_pay"];
const REQUIRED_ONE_OF = ["hourly_rate", "salary"];

function normalizeColumnName(column: string): string {
  return column.toLowerCase().trim().replace(/\s+/g, "_");
}

export function parseCSVFromString(csvContent: string): ParsedCSVResult {
  const results = Papa.parse(csvContent, {
    header: true,
    skipEmptyLines: true,
    dynamicTyping: true,
  });

  const errors: string[] = [];

  if (!results.data || results.data.length === 0) {
    return {
      success: false,
      data: [],
      errors: ["CSV file is empty or contains no valid data rows"],
      totalRows: 0,
    };
  }

  // Validate structure
  const validation = validateCSVStructure(results.data);
  if (!validation.isValid) {
    return {
      success: false,
      data: [],
      errors: validation.errors,
      totalRows: results.data.length,
    };
  }

  // Transform to employee records
  try {
    const employeeRecords = transformToEmployeeRecords(results.data);
    return {
      success: true,
      data: employeeRecords,
      errors: [],
      totalRows: employeeRecords.length,
    };
  } catch (error) {
    return {
      success: false,
      data: [],
      errors: [
        error instanceof Error ? error.message : "Failed to transform CSV data",
      ],
      totalRows: results.data.length,
    };
  }
}

export function parseCSV(file: File): Promise<ParsedCSVResult> {
  return new Promise((resolve) => {
    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      dynamicTyping: true,
      complete: (results) => {
        const errors: string[] = [];

        if (!results.data || results.data.length === 0) {
          resolve({
            success: false,
            data: [],
            errors: ["CSV file is empty or contains no valid data rows"],
            totalRows: 0,
          });
          return;
        }

        // Validate structure
        const validation = validateCSVStructure(results.data);
        if (!validation.isValid) {
          resolve({
            success: false,
            data: [],
            errors: validation.errors,
            totalRows: results.data.length,
          });
          return;
        }

        // Transform to employee records
        try {
          const employeeRecords = transformToEmployeeRecords(results.data);
          resolve({
            success: true,
            data: employeeRecords,
            errors: [],
            totalRows: employeeRecords.length,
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
          });
        }
      },
      error: (error) => {
        resolve({
          success: false,
          data: [],
          errors: [`CSV parsing failed: ${error.message}`],
          totalRows: 0,
        });
      },
    });
  });
}

export function validateCSVStructure(data: any[]): ValidationResult {
  const errors: string[] = [];
  const missingColumns: string[] = [];

  if (!data || data.length === 0) {
    return {
      isValid: false,
      missingColumns: [],
      errors: ["No data rows found in CSV"],
    };
  }

  // Get all column names (normalized)
  const firstRow = data[0];
  const columnNames = Object.keys(firstRow).map(normalizeColumnName);

  // Check required columns
  for (const required of REQUIRED_COLUMNS) {
    if (!columnNames.includes(normalizeColumnName(required))) {
      missingColumns.push(required);
    }
  }

  // Check at least one of hourly_rate, salary, or pay_type exists
  const hasHourlyRate = columnNames.includes("hourly_rate");
  const hasSalary = columnNames.includes("salary");
  const hasPayType = columnNames.includes("pay_type");

  if (!hasHourlyRate && !hasSalary && !hasPayType) {
    missingColumns.push("hourly_rate OR salary OR pay_type");
  }

  if (missingColumns.length > 0) {
    errors.push(`Missing required columns: ${missingColumns.join(", ")}`);
  }

  // Validate data quality in rows
  let emptyNameCount = 0;
  let invalidNumberCount = 0;

  for (let i = 0; i < Math.min(data.length, 100); i++) {
    const row = data[i];
    const normalizedRow: Record<string, any> = {};

    for (const [key, value] of Object.entries(row)) {
      normalizedRow[normalizeColumnName(key)] = value;
    }

    if (!normalizedRow.name || String(normalizedRow.name).trim() === "") {
      emptyNameCount++;
    }

    if (
      isNaN(Number(normalizedRow.hours_worked)) ||
      isNaN(Number(normalizedRow.gross_pay))
    ) {
      invalidNumberCount++;
    }
  }

  if (emptyNameCount > data.length * 0.5) {
    errors.push("Too many rows with missing employee names");
  }

  if (invalidNumberCount > data.length * 0.3) {
    errors.push(
      "Too many rows with invalid numeric values (hours_worked, gross_pay)"
    );
  }

  return {
    isValid: errors.length === 0,
    missingColumns,
    errors,
  };
}

export function transformToEmployeeRecords(data: any[]): EmployeeRecord[] {
  return data.map((row, index) => {
    const normalizedRow: Record<string, any> = {};

    // Normalize all column names
    for (const [key, value] of Object.entries(row)) {
      normalizedRow[normalizeColumnName(key)] = value;
    }

    // Validate required fields
    const name = String(normalizedRow.name || "").trim();
    if (!name) {
      throw new Error(`Row ${index + 1}: Missing employee name`);
    }

    const location = String(normalizedRow.location || "").trim();
    if (!location) {
      throw new Error(`Row ${index + 1}: Missing location`);
    }

    const hours_worked = Number(normalizedRow.hours_worked);
    if (isNaN(hours_worked) || hours_worked < 0) {
      throw new Error(`Row ${index + 1}: Invalid hours_worked value`);
    }

    const gross_pay = Number(normalizedRow.gross_pay);
    if (isNaN(gross_pay) || gross_pay < 0) {
      throw new Error(`Row ${index + 1}: Invalid gross_pay value`);
    }

    const record: EmployeeRecord = {
      name,
      location,
      hours_worked,
      gross_pay,
    };

    // Add optional fields
    if (
      normalizedRow.hourly_rate !== undefined &&
      normalizedRow.hourly_rate !== null
    ) {
      const hourly_rate = Number(normalizedRow.hourly_rate);
      if (!isNaN(hourly_rate) && hourly_rate > 0) {
        record.hourly_rate = hourly_rate;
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

    // Parse job_title independently of region
    if (normalizedRow.job_title) {
      record.job_title = String(normalizedRow.job_title).trim();
    }

    // Parse pay_type if present with normalization
    if (normalizedRow.pay_type) {
      const rawType = String(normalizedRow.pay_type).toLowerCase().trim();
      const normalizedType = rawType.replace(/[-\s]+/g, "_");
      if (
        ["hourly", "salary", "piece_rate", "commission"].includes(
          normalizedType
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

    // Parse rest_break_pay if present
    if (
      normalizedRow.rest_break_pay !== undefined &&
      normalizedRow.rest_break_pay !== null
    ) {
      const restBreakPay = Number(normalizedRow.rest_break_pay);
      if (!isNaN(restBreakPay) && restBreakPay >= 0) {
        record.rest_break_pay = restBreakPay;
      }
    }

    // Parse work_schedule if present
    if (normalizedRow.work_schedule) {
      try {
        let scheduleData = normalizedRow.work_schedule;

        // If it's a string, try to parse as JSON or comma-separated
        if (typeof scheduleData === "string") {
          scheduleData = scheduleData.trim();

          // Try JSON parse first
          if (scheduleData.startsWith("[")) {
            scheduleData = JSON.parse(scheduleData);
          } else {
            // Split by comma
            scheduleData = scheduleData.split(",").map((d: string) => d.trim());
          }
        }

        // Validate it's an array
        if (Array.isArray(scheduleData)) {
          // Validate date format (YYYY-MM-DD)
          const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
          const validDates = scheduleData.filter(
            (date: string) =>
              typeof date === "string" && dateRegex.test(date.trim())
          );

          if (validDates.length > 0) {
            record.work_schedule = validDates.map((d: string) => d.trim());
          }
        }
      } catch (e) {
        // Silently skip invalid work_schedule data
      }
    }

    // Preserve all other columns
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
        record[key] = value;
      }
    }

    return record;
  });
}
