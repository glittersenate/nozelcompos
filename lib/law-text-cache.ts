export interface LawTextPreview {
  citation: string;
  title: string;
  summary: string;
  effectiveDate?: string;
}

const LAW_PREVIEWS: Record<string, LawTextPreview> = {
  "CA Labor Code §510": {
    citation: "CA Labor Code §510",
    title: "Overtime Compensation Requirements",
    summary:
      "1.5x after 8 hours/day or 40 hours/week, 2x after 12 hours/day. Special 7th day rules apply.",
  },
  "CA Labor Code §1182.12": {
    citation: "CA Labor Code §1182.12",
    title: "Minimum Wage Rates",
    summary:
      "$16.00 (2024), $16.50 (2025), $16.90 (2026). Indexed to inflation with 3.5% cap.",
  },
  "CA Labor Code §512": {
    citation: "CA Labor Code §512",
    title: "Meal Period Requirements",
    summary:
      "30 minutes for shifts over 5 hours. Second meal period after 10 hours. Premium pay for missed breaks.",
  },
  "CA Labor Code §226.1": {
    citation: "CA Labor Code §226.1",
    title: "Rest Break Requirements",
    summary: "10-minute paid rest break per 4 hours worked or major fraction.",
  },
  "CA Labor Code §2802": {
    citation: "CA Labor Code §2802",
    title: "Employee Misclassification",
    summary:
      "Employer must indemnify employee for expenses. Misclassification penalties apply.",
  },
  "NY Labor Law §650": {
    citation: "NY Labor Law §650",
    title: "Minimum Wage Rates",
    summary:
      "NYC/Long Island/Westchester: $17/hr (2026). Rest of State: $16/hr (2026). Regional variations apply.",
  },
  "NY Labor Law §160": {
    citation: "NY Labor Law §160",
    title: "Overtime Pay Requirements",
    summary:
      "1.5x after 40 hours/week for most workers. Special rules for residential workers (44 hours).",
  },
  "NY Labor Law §195": {
    citation: "NY Labor Law §195",
    title: "Wage Theft Prevention Act (WTPA)",
    summary:
      "Employers must provide written notice of wage rates, pay schedules, and detailed pay stubs.",
  },
  "NY Labor Law §196-d": {
    citation: "NY Labor Law §196-d",
    title: "Tip Credit Rules",
    summary:
      "Tipped service: $14.15 cash wage. Food service: $11.35 cash wage. Illegal to pool tips with managers.",
  },
  "FLSA §206": {
    citation: "FLSA §206",
    title: "Federal Minimum Wage Standards",
    summary: "$7.25/hr federal minimum wage (unchanged since 2009).",
  },
  "FLSA §207": {
    citation: "FLSA §207",
    title: "Federal Overtime Pay Requirements",
    summary:
      "1.5x after 40 hours/week. Applies to non-exempt employees nationwide.",
  },
  "FLSA §203(m)": {
    citation: "FLSA §203(m)",
    title: "Tip Credit Provisions",
    summary:
      "$2.13/hr cash wage + tips to reach minimum wage. Strict record-keeping required.",
  },
  "Minimum Wages Act, 1948": {
    citation: "Minimum Wages Act, 1948",
    title: "Statutory Minimum Wages in India",
    summary:
      "State-specific minimum wages. Delhi unskilled: ~₹18,000/month (₹86.5/hr).",
  },
  "Factories Act, 1948 §59": {
    citation: "Factories Act, 1948 §59",
    title: "Overtime Provisions for Factory Workers",
    summary: "Double time for >9 hours/day or 48 hours/week in factories.",
  },
};

export function getLawTextPreview(citation: string): LawTextPreview | null {
  // Try exact match first
  if (LAW_PREVIEWS[citation]) {
    return LAW_PREVIEWS[citation];
  }

  // Try fuzzy match for minor variations
  const normalizedCitation = citation.trim();
  for (const key in LAW_PREVIEWS) {
    if (
      normalizedCitation.toLowerCase().includes(key.toLowerCase()) ||
      key.toLowerCase().includes(normalizedCitation.toLowerCase())
    ) {
      return LAW_PREVIEWS[key];
    }
  }

  return null;
}
