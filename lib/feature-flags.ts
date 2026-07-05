import { SupportedState } from "./compliance/types";

export interface FeatureFlags {
  copilotEnabled: boolean;
  copilotBetaUsers: string[];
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
  };
}

export async function isCopilotEnabledForUser(
  userId: string,
 ): Promise<boolean> {
  const flags = getFeatureFlags(userId);
  return flags.copilotEnabled;
}

export const SUPPORTED_STATES: SupportedState[] = ["CA", "NY", "OH", "PA"];

export function isSupportedState(state: string): boolean {
  return (SUPPORTED_STATES as string[]).includes(state);
}


