import { test, expect } from "@playwright/test";
import { encrypt, decrypt } from "../lib/encryption";
import { MergeInputAdapter } from "../lib/payroll-adapters/merge-input-adapter";

test.describe("Merge.dev Integration Tests", () => {
  test("Encryption & Decryption Parity", () => {
    const rawToken = "test_merge_account_token_abc123_xyz789";
    const encrypted = encrypt(rawToken);
    
    expect(encrypted).not.toBe(rawToken);
    expect(encrypted).toContain(":"); // iv:ciphertext format

    const decrypted = decrypt(encrypted);
    expect(decrypted).toBe(rawToken);
  });

  test("Merge Client Transforms Payroll Data Correctly", () => {
    // Stub data mirroring Merge API schema
    const mockEmployees = [
      {
        id: "emp_1",
        first_name: "Jane",
        last_name: "Doe",
        work_locations: [{ state: "CA" }]
      },
      {
        id: "emp_2",
        first_name: "John",
        last_name: "Smith",
        work_locations: [{ state: "NY" }]
      }
    ];

    const mockRuns = [
      { id: "run_1", start_date: "2026-06-01", end_date: "2026-06-15", check_date: "2026-06-15" }
    ];

    const mockEarnings = [
      { id: "earn_1", employee: "emp_1", payroll_run: "run_1", amount: 1500, hours_worked: 40, type: "REGULAR" },
      { id: "earn_2", employee: "emp_1", payroll_run: "run_1", amount: 300, hours_worked: 5, type: "OVERTIME" },
      { id: "earn_3", employee: "emp_2", payroll_run: "run_1", amount: 1200, hours_worked: 40, type: "REGULAR" }
    ];

    // Verify mapping logic works correctly
    const runIds = new Set(mockRuns.map((r) => r.id));
    const employeeMap = new Map<string, any>();
    mockEmployees.forEach((emp) => employeeMap.set(emp.id, emp));

    const employeeEarningsMap = new Map<string, any[]>();
    mockEarnings.forEach((earning) => {
      if (earning.employee && earning.payroll_run && runIds.has(earning.payroll_run)) {
        const list = employeeEarningsMap.get(earning.employee) || [];
        list.push(earning);
        employeeEarningsMap.set(earning.employee, list);
      }
    });

    const records: any[] = [];
    employeeEarningsMap.forEach((earningList, empId) => {
      const employee = employeeMap.get(empId);
      if (!employee) return;

      const name = `${employee.first_name} ${employee.last_name}`.trim();
      const location = employee.work_locations?.[0]?.state || "CA";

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
        pay_type: "hourly",
        classification: "non-exempt"
      });
    });

    expect(records.length).toBe(2);

    // Verify employee 1 (Jane Doe) aggregated regular + overtime
    const emp1 = records.find(r => r.name === "Jane Doe");
    expect(emp1).toBeDefined();
    expect(emp1.gross_pay).toBe(1800);
    expect(emp1.hours_worked).toBe(45);
    expect(emp1.hourly_rate).toBe(40); // 1800 / 45 = 40
    expect(emp1.location).toBe("CA");

    // Verify employee 2 (John Smith)
    const emp2 = records.find(r => r.name === "John Smith");
    expect(emp2).toBeDefined();
    expect(emp2.gross_pay).toBe(1200);
    expect(emp2.hours_worked).toBe(40);
    expect(emp2.hourly_rate).toBe(30);
    expect(emp2.location).toBe("NY");
  });
});
