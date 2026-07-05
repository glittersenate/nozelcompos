import { NextRequest, NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { getViolationsByCheck, getComplianceCheck } from "@/lib/db/queries";
import { retrieveLaw } from "@/lib/rag";
import { normalizeState } from "@/lib/ca-rules";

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
      let stateFilter: string | undefined = undefined;
      let checkDate = check.created_at ? new Date(check.created_at) : new Date();

      const rawEmployees = check.raw_data;
      if (rawEmployees && Array.isArray(rawEmployees)) {
        for (const emp of rawEmployees) {
          if (emp.location && !stateFilter) {
            stateFilter = normalizeState(emp.location);
          }
          if (emp.city && !cityFilter) {
            cityFilter = emp.city;
          } else if (emp.location && typeof emp.location === "string" && emp.location.includes(",") && !cityFilter) {
            const parts = emp.location.split(",").map((s: string) => s.trim());
            const potentialCity = parts.find((p: string) => !["CA", "California", "USA"].includes(p));
            if (potentialCity) {
              cityFilter = potentialCity;
            }
          }
          if (cityFilter && stateFilter) {
            break;
          }
        }

        if (!stateFilter && violations && violations.length > 0) {
          for (const violation of violations) {
            const citation = violation.law_citation || "";
            if (citation.includes("CA Labor Code") || citation.includes("IWC")) {
              stateFilter = "CA";
              break;
            }
            if (citation.includes("NY Labor Law")) {
              stateFilter = "NY";
              break;
            }
            if (citation.includes("Ohio Rev") || citation.includes("ORC")) {
              stateFilter = "OH";
              break;
            }
            if (citation.includes("PA Minimum Wage") || citation.includes("43 P.S.")) {
              stateFilter = "PA";
              break;
            }
          }
        }

        if (!stateFilter) {
          console.warn("State could not be detected from employee location or violations. Defaulting to CA.");
          stateFilter = "CA";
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
          const chunks = await retrieveLaw(query, {
            topK: 3,
            effectiveDate: checkDate,
            city: cityFilter,
            state: stateFilter,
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

