import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import {
  getBatchUpload,
  getComplianceChecksByBatch,
  getViolationsByBatch,
  getUser,
} from "@/lib/db/queries";
import { BatchResultsClient } from "./batch-results-client";

interface BatchResultsPageProps {
  params: {
    batchId: string;
  };
}

export default async function BatchResultsPage({
  params,
}: BatchResultsPageProps) {
  const { userId } = await auth();
  if (!userId) redirect("/sign-in");

  const batch = await getBatchUpload(params.batchId, userId);
  if (!batch) redirect("/dashboard");

  const checks = await getComplianceChecksByBatch(params.batchId, userId);
  const violations = await getViolationsByBatch(params.batchId, userId);
  const user = await getUser(userId);
  if (!user) redirect("/sign-in");

  // Determine if any checks are still processing
  const isProcessing = checks.some((c) => c.processing_time_seconds === null);

  return (
    <BatchResultsClient
      batch={batch}
      initialChecks={checks}
      initialViolations={violations}
      isProcessing={isProcessing}
    />
  );
}
