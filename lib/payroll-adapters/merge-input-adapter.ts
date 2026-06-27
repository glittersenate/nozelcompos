import { EmployeeRecord } from "../csv-parser";
import { recordMergeApiCall } from "../monitoring/merge-metrics";

interface MergeEmployee {
  id: string;
  first_name: string;
  last_name: string;
  work_locations?: Array<{ state?: string; city?: string }>;
}

interface MergePayrollRun {
  id: string;
  start_date: string;
  end_date: string;
  check_date: string;
}

interface MergeEarning {
  id: string;
  employee?: string;
  payroll_run?: string;
  amount?: number;
  hours_worked?: number;
  type?: string;
}

export class MergeInputAdapter {
  private static baseUrl = "https://api.merge.dev/api/hris/v1";

  private static async fetchWithRetry(
    endpoint: string,
    accountToken: string,
    params: Record<string, string> = {},
    retries = 3,
    delay = 1000
  ): Promise<any> {
    const apiKey = process.env.MERGE_PRODUCTION_ACCESS_KEY;
    if (!apiKey) {
      throw new Error("MERGE_PRODUCTION_ACCESS_KEY environment variable is not set");
    }

    const url = new URL(`${this.baseUrl}${endpoint}`);
    Object.entries(params).forEach(([key, val]) => url.searchParams.append(key, val));

    for (let attempt = 1; attempt <= retries; attempt++) {
      const startTime = Date.now();
      try {
        const response = await fetch(url.toString(), {
          method: "GET",
          headers: {
            Authorization: `Bearer ${apiKey}`,
            "X-Account-Token": accountToken,
            "Content-Type": "application/json",
          },
        });

        recordMergeApiCall(endpoint, Date.now() - startTime);

        if (response.status === 429) {
          // Rate limit: parse retry-after or use exponential backoff
          const retryAfter = response.headers.get("retry-after");
          const waitTime = retryAfter ? parseInt(retryAfter, 10) * 1000 : delay * Math.pow(2, attempt);
          await new Promise((resolve) => setTimeout(resolve, waitTime));
          continue;
        }

        if (!response.ok) {
          throw new Error(`Merge API Error: ${response.status} ${response.statusText}`);
        }

        return await response.json();
      } catch (error) {
        recordMergeApiCall(endpoint, Date.now() - startTime);
        if (attempt === retries) {
          throw error;
        }
        await new Promise((resolve) => setTimeout(resolve, delay * Math.pow(2, attempt)));
      }
    }
  }

  /**
   * Helper to extract cursor from full URL or relative path
   */
  private static extractCursor(nextUrl: string | null): string | null {
    if (!nextUrl) return null;
    try {
      const parsed = new URL(nextUrl);
      return parsed.searchParams.get("cursor");
    } catch (_) {
      const match = nextUrl.match(/[?&]cursor=([^&]+)/);
      return match ? decodeURIComponent(match[1]) : nextUrl;
    }
  }

  /**
   * Fetch all employees for the linked account
   */
  public static async getEmployees(accountToken: string): Promise<MergeEmployee[]> {
    let results: MergeEmployee[] = [];
    let cursor: string | null = null;

    do {
      const params: Record<string, string> = { page_size: "100" };
      if (cursor) params.cursor = cursor;

      const data = await this.fetchWithRetry("/employees", accountToken, params);
      results = results.concat(data.results || []);
      cursor = this.extractCursor(data.next);
    } while (cursor);

    return results;
  }

  /**
   * Fetch payroll runs, optionally filtered by date range
   */
  public static async getPayrollRuns(
    accountToken: string,
    startDate?: string,
    endDate?: string
  ): Promise<MergePayrollRun[]> {
    let results: MergePayrollRun[] = [];
    let cursor: string | null = null;

    do {
      const params: Record<string, string> = { page_size: "100" };
      if (startDate) params.started_after = startDate;
      if (endDate) params.ended_before = endDate;
      if (cursor) params.cursor = cursor;

      const data = await this.fetchWithRetry("/payroll-runs", accountToken, params);
      results = results.concat(data.results || []);
      cursor = this.extractCursor(data.next);
    } while (cursor);

    return results;
  }

  /**
   * Fetch all earnings
   */
  public static async getEarnings(accountToken: string): Promise<MergeEarning[]> {
    let results: MergeEarning[] = [];
    let cursor: string | null = null;

    do {
      const params: Record<string, string> = { page_size: "100" };
      if (cursor) params.cursor = cursor;

      const data = await this.fetchWithRetry("/earnings", accountToken, params);
      results = results.concat(data.results || []);
      cursor = this.extractCursor(data.next);
    } while (cursor);

    return results;
  }

  /**
   * Sync and transform Merge payroll/employee data into standard EmployeeRecord[]
   */
  public static async transformToEmployeeRecords(
    accountToken: string,
    startDate?: string,
    endDate?: string
  ): Promise<EmployeeRecord[]> {
    // 1. Fetch data from Merge API
    const [employees, runs, earnings] = await Promise.all([
      this.getEmployees(accountToken),
      this.getPayrollRuns(accountToken, startDate, endDate),
      this.getEarnings(accountToken),
    ]);

    const runIds = new Set(runs.map((r) => r.id));

    // Map to quickly find an employee's location/details
    const employeeMap = new Map<string, MergeEmployee>();
    employees.forEach((emp) => employeeMap.set(emp.id, emp));

    // Group earnings by employee for the filtered payroll runs
    const employeeEarningsMap = new Map<string, MergeEarning[]>();
    earnings.forEach((earning) => {
      if (earning.employee && earning.payroll_run && runIds.has(earning.payroll_run)) {
        const list = employeeEarningsMap.get(earning.employee) || [];
        list.push(earning);
        employeeEarningsMap.set(earning.employee, list);
      }
    });

    const records: EmployeeRecord[] = [];

    // Create EmployeeRecord for each employee with earnings in the run(s)
    employeeEarningsMap.forEach((earningList, empId) => {
      const employee = employeeMap.get(empId);
      if (!employee) return;

      const name = `${employee.first_name} ${employee.last_name}`.trim();
      const location = employee.work_locations?.[0]?.state || "CA"; // Default to CA

      let grossPay = 0;
      let hoursWorked = 0;

      earningList.forEach((earning) => {
        grossPay += earning.amount || 0;
        hoursWorked += earning.hours_worked || 0;
      });

      const hourlyRate = hoursWorked > 0 ? parseFloat((grossPay / hoursWorked).toFixed(2)) : 0;

      records.push({
        name,
        location,
        gross_pay: parseFloat(grossPay.toFixed(2)),
        hours_worked: parseFloat(hoursWorked.toFixed(2)),
        hourly_rate: hourlyRate,
        pay_type: "hourly", // Default
        classification: "non-exempt", // Default non-exempt for safety check
      });
    });

    return records;
  }
}
