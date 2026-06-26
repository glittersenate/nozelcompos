export interface FeatureFlags {
  copilotEnabled: boolean;
  copilotBetaUsers: string[];
  caOnlyMode: boolean;
}

function parseBetaUsers(rawValue?: string): string[] {
  if (!rawValue) return [];
  return rawValue
    .split(",")
    .map((value) => value.trim())
    .filter((value) => value.length > 0);
}

export function getFeatureFlags(userId: string): FeatureFlags {
  const globalEnabled = process.env.COPILOT_ENABLED === "true";
  const betaUsers = parseBetaUsers(process.env.COPILOT_BETA_USERS);
  const isBetaUser = betaUsers.includes(userId);

  return {
    copilotEnabled: globalEnabled || isBetaUser,
    copilotBetaUsers: betaUsers,
    caOnlyMode: process.env.CA_ONLY_MODE !== "false",
  };
}

export async function isCopilotEnabledForUser(
  userId: string,
): Promise<boolean> {
  const flags = getFeatureFlags(userId);
  return flags.copilotEnabled;
}

export function isCAOnlyMode(): boolean {
  return process.env.CA_ONLY_MODE !== "false";
}

/**
 * V2 sales motion — the /book-demo intake form is on by default.
 * Set BOOK_DEMO_ENABLED=false to hide the page and reject submissions
 * without redeploying (e.g. during sales-team capacity dips).
 */
export function isBookDemoEnabled(): boolean {
  return process.env.BOOK_DEMO_ENABLED !== "false";
}
