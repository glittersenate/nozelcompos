import { NextRequest, NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { openai, buildDataCorrectionPrompt, GPT_MODEL } from "@/lib/openai";
import type { EmployeeRecord } from "@/lib/csv-parser";

export async function POST(req: NextRequest) {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const { employeeRecords, dataIssues } = body;

    if (!employeeRecords || !Array.isArray(employeeRecords)) {
      return NextResponse.json(
        { error: "Invalid request: employeeRecords required" },
        { status: 400 }
      );
    }

    if (!dataIssues) {
      return NextResponse.json(
        { error: "Invalid request: dataIssues required" },
        { status: 400 }
      );
    }

    // Build correction prompt
    const prompt = buildDataCorrectionPrompt(employeeRecords, dataIssues);

    // Call GPT-4 with JSON mode
    const response = await openai.chat.completions.create({
      model: GPT_MODEL,
      temperature: 0.3, // Deterministic corrections
      response_format: { type: "json_object" },
      messages: [
        {
          role: "user",
          content: prompt,
        },
      ],
    });

    const responseText = response.choices[0]?.message?.content || "{}";
    const correctionResult = JSON.parse(responseText);

    if (!correctionResult.corrected_employees) {
      throw new Error("Invalid AI response structure");
    }

    // Build corrected data array and diff report
    const correctedData: EmployeeRecord[] = employeeRecords.map((emp, idx) => {
      const correction = correctionResult.corrected_employees.find(
        (c: any) => c.original_index === idx
      );
      return correction?.corrected_record || emp;
    });

    // Build corrections_applied list with before/after diffs
    const correctionsApplied: Array<{
      employee_index: number;
      field: string;
      before: any;
      after: any;
      reason: string;
    }> = [];

    correctionResult.corrected_employees.forEach((correction: any) => {
      const idx = correction.original_index;
      const original = employeeRecords[idx];
      const corrected = correction.corrected_record;

      Object.entries(correction.corrections || {}).forEach(
        ([field, newValue]: [string, any]) => {
          const oldValue = (original as Record<string, any>)[field];
          let reason = "";

          if (field === "gross_pay" && oldValue < 0) {
            reason = "Negative pay corrected to 0";
          } else if (
            field === "name" &&
            (!oldValue || String(oldValue).trim() === "")
          ) {
            reason = "Inferred missing employee name from context";
          } else if (
            field === "location" &&
            (!oldValue || String(oldValue).trim() === "")
          ) {
            reason = "Inferred missing location";
          } else if (field === "pay_type") {
            reason = "Inferred pay type from hourly_rate/salary fields";
          } else if (
            field === "hours_worked" &&
            (isNaN(oldValue) || oldValue < 0)
          ) {
            reason = "Corrected invalid hours_worked";
          } else {
            reason = `Corrected ${field}`;
          }

          correctionsApplied.push({
            employee_index: idx,
            field,
            before: oldValue,
            after: newValue,
            reason,
          });
        }
      );
    });

    return NextResponse.json({
      success: true,
      corrected_data: correctedData,
      corrections_applied: correctionsApplied,
      total_corrections: correctionsApplied.length,
    });
  } catch (error) {
    console.error("Data correction error:", error);
    return NextResponse.json(
      {
        success: false,
        error:
          error instanceof Error ? error.message : "Data correction failed",
      },
      { status: 500 }
    );
  }
}
