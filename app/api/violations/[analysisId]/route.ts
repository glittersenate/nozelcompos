import { NextRequest, NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { getViolationsByCheck, getComplianceCheck } from "@/lib/db/queries";
import { retrieveCALaw } from "@/lib/rag";

export async function GET(
  req: NextRequest,
  { params }: { params: { analysisId: string } }
) {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const check = await getComplianceCheck(params.analysisId, userId);
    if (!check) {
      return NextResponse.json(
        { error: "Analysis not found" },
        { status: 404 }
      );
    }

    const violations = await getViolationsByCheck(params.analysisId);

    const { searchParams } = new URL(req.url);
    const includeLawContext = searchParams.get("include_law_context") === "true";

    if (includeLawContext && violations && violations.length > 0) {
      let cityFilter: string | undefined = undefined;
      let checkDate = check.created_at ? new Date(check.created_at) : new Date();

      const rawEmployees = check.raw_data;
      if (rawEmployees && Array.isArray(rawEmployees)) {
        for (const emp of rawEmployees) {
          if (emp.city) {
            cityFilter = emp.city;
            break;
          } else if (emp.location && typeof emp.location === "string" && emp.location.includes(",")) {
            const parts = emp.location.split(",").map((s: string) => s.trim());
            const potentialCity = parts.find((p: string) => !["CA", "California", "USA"].includes(p));
            if (potentialCity) {
              cityFilter = potentialCity;
              break;
            }
          }
        }

        for (const emp of rawEmployees) {
          if (emp.work_schedule && Array.isArray(emp.work_schedule) && emp.work_schedule.length > 0) {
            const firstDate = new Date(emp.work_schedule[0]);
            if (!isNaN(firstDate.getTime())) {
              checkDate = firstDate;
              break;
            }
          }
        }
      }

      const uniqueViolationTypes = Array.from(
        new Set(violations.map((v: any) => v.violation_type).filter(Boolean))
      );

      const lawContexts: Record<string, any[]> = {};

      await Promise.all(
        uniqueViolationTypes.map(async (vType: any) => {
          const query = typeof vType === "string" ? vType.replace(/_/g, " ").toLowerCase() : "";
          const chunks = await retrieveCALaw(query, {
            topK: 3,
            effectiveDate: checkDate,
            city: cityFilter,
          });
          lawContexts[vType] = chunks;
        })
      );

      const enrichedViolations = violations.map((v: any) => ({
        ...v,
        law_context: lawContexts[v.violation_type] || [],
      }));

      return NextResponse.json({ success: true, violations: enrichedViolations });
    }

    return NextResponse.json({ success: true, violations });
  } catch (error) {
    console.error("Error fetching violations:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

