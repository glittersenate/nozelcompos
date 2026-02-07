import { NextRequest, NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { openai, buildDataCorrectionPrompt, GPT_MODEL } from "@/lib/openai";
import type { EmployeeRecord } from "@/lib/csv-parser";

export async function POST(req: NextRequest) {
  try {
    const { userId } = await auth();
    console.log("Auth check - userId:", userId);
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    console.log("Request body keys:", Object.keys(body));
    const { employeeRecords, dataIssues } = body;

    if (!employeeRecords || !Array.isArray(employeeRecords)) {
      console.error("Invalid employeeRecords:", employeeRecords);
      return NextResponse.json(
        { error: "Invalid request: employeeRecords required" },
        { status: 400 },
      );
    }

    if (!dataIssues) {
      console.error("Missing dataIssues");
      return NextResponse.json(
        { error: "Invalid request: dataIssues required" },
        { status: 400 },
      );
    }

    console.log(`Processing ${employeeRecords.length} employee records`);

    // Build correction prompt
    const prompt = buildDataCorrectionPrompt(employeeRecords, dataIssues);
    console.log("Prompt built successfully");

    // Call GPT-4 with JSON mode
    const response = await openai.chat.completions.create({
      model: GPT_MODEL,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "user",
          content: prompt,
        },
      ],
    });

    console.log("OpenAI response received");
    const responseText = response.choices[0]?.message?.content || "{}";
    console.log("AI Response text:", responseText);
    console.log("AI Response length:", responseText.length);
    const correctionResult = JSON.parse(responseText);
    console.log("Parsed correction result:", correctionResult);

    if (!correctionResult.corrected_employees) {
      console.error(
        "Missing corrected_employees in response:",
        correctionResult,
      );
      throw new Error("Invalid AI response structure");
    }

    // Build corrected data array and diff report
    const correctedData: EmployeeRecord[] = employeeRecords.map((emp, idx) => {
      const correction = correctionResult.corrected_employees.find(
        (c: any) => c.original_index === idx,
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

      console.log(`Comparing employee ${idx}:`, { original, corrected });

      // Compare all fields to detect changes (AI doesn't always populate corrections field)
      Object.keys(corrected).forEach((field) => {
        const oldValue = (original as Record<string, any>)[field];
        const newValue = (corrected as Record<string, any>)[field];

        console.log(`  Field ${field}: "${oldValue}" vs "${newValue}"`);

        // Only add to corrections if value actually changed
        if (JSON.stringify(oldValue) !== JSON.stringify(newValue)) {
          console.log(`    -> CHANGED!`);
          let reason = "";

          if (field === "gross_pay" && oldValue < 0) {
            reason = "Negative pay corrected to 0";
          } else if (
            field === "name" &&
            (!oldValue || String(oldValue).trim() === "")
          ) {
            reason = "Corrected missing employee name";
          } else if (
            field === "location" &&
            (!oldValue || String(oldValue).trim() === "")
          ) {
            reason = "Inferred missing location";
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
      });
    });

    console.log(`Returning ${correctionsApplied.length} corrections`);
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
      { status: 500 },
    );
  }
}
