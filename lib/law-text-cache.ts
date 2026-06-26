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
  "CA IWC Wage Order §4": {
    citation: "CA IWC Wage Order §4",
    title: "Split Shift Premium Requirements",
    summary:
      "1 hour premium at minimum wage for split shifts (non-consecutive work periods >1hr apart).",
  },
  "CA Labor Code §226(a)": {
    citation: "CA Labor Code §226(a)",
    title: "Itemized Wage Statement (Paystub) Requirements",
    summary:
      "Employers must provide itemized statements showing: gross wages, hours, rates, deductions, net wages, pay period dates. $50-$4,000 penalties.",
  },
  "CA Labor Code §221": {
    citation: "CA Labor Code §221",
    title: "Prohibition on Wage Deductions",
    summary:
      "Illegal for employer to collect or receive wages already paid. No deductions for cash shortages, breakage, losses.",
  },
  "CA Labor Code §226.7": {
    citation: "CA Labor Code §226.7",
    title: "Meal and Rest Break Penalties",
    summary:
      "One hour of pay at regular rate for each day meal/rest break not provided. No rounding or averaging.",
  },
  "CA Labor Code §246": {
    citation: "CA Labor Code §246",
    title: "Paid Sick Leave Requirements",
    summary:
      "Employees accrue 1 hour per 30 hours worked. Minimum 24 hours/year accrual. 3 days (24 hours) per year usage. No retaliation for use.",
  },
  "CA Labor Code §857": {
    citation: "CA Labor Code §857",
    title: "Agricultural Worker Overtime",
    summary:
      "Overtime after 40 hours/week or 8.5 hours/day (fully phased in). Agricultural workers have same OT rights as other workers.",
  },
  "CA Wage Order 15": {
    citation: "CA Wage Order 15",
    title: "Domestic Worker Protections (CA)",
    summary:
      "Live-out: OT after 9 hrs/day or 45 hrs/week. Live-in: different rules. Written agreements required.",
  },
  "CA Labor Code §201-203": {
    citation: "CA Labor Code §201-203",
    title: "Final Wage Payment Timing",
    summary:
      "Fired: immediately. Quit with <72hrs notice: 72 hours. Quit with 72hrs+ notice: last day. Waiting time penalty: 1 day wages × days late (max 30).",
  },
  "CA Labor Code §204": {
    citation: "CA Labor Code §204",
    title: "Payment Frequency (CA)",
    summary:
      "Semi-monthly minimum. Specific timing for different employee types. Monthly prohibited for most workers.",
  },
  "CA Labor Code §511": {
    citation: "CA Labor Code §511",
    title: "Alternative Workweek Schedules",
    summary:
      "4×10 or other schedules require 2/3 secret ballot employee vote + DLSE filing. Without proper election: standard OT rules apply.",
  },
  "CA Labor Code §1182.14": {
    citation: "CA Labor Code §1182.14",
    title: "Healthcare Worker Overtime Limits (CA)",
    summary:
      "Cannot require >12 hrs/day or 80 hrs/2 weeks except emergencies. Patient safety protections. Nurses' rights.",
  },
  "CA Labor Code §512, Brinker": {
    citation: "CA Labor Code §512, Brinker Restaurant Corp. v. DLSE",
    title: "Meal Break Timing - Brinker Decision",
    summary:
      "Meal break must START before end of 5th hour (not complete by). Employer must provide opportunity, not ensure breaks taken. Timing is critical.",
  },
  "CA Labor Code §224": {
    citation: "CA Labor Code §224",
    title: "Wage Deduction Restrictions (CA)",
    summary:
      "Illegal to deduct wages for: losses, damages, cash register shortages, loans with excessive interest. Cannot reduce below minimum wage.",
  },
  "CA Labor Code §227.3": {
    citation: "CA Labor Code §227.3",
    title: "Vacation Wages (CA)",
    summary:
      "Accrued vacation = earned wages. Must pay out at termination. Cannot forfeit. Use-it-or-lose-it policies prohibited.",
  },
  "CA Labor Code §2068": {
    citation: "CA Labor Code §2068",
    title: "Bereavement Leave (CA)",
    summary:
      "5 days unpaid bereavement leave for death of family member. Qualifying events specified. Small employer exemptions.",
  },
  CFRA: {
    citation: "California Family Rights Act",
    title: "Family and Medical Leave (CA)",
    summary:
      "12 weeks protected leave for family care, own serious health condition. Employers 5+ employees. Job restoration rights.",
  },
  "CA Labor Code §226.2": {
    citation: "CA Labor Code §226.2",
    title: "Piece-Rate Rest Break Compensation",
    summary:
      "Employers must compensate piece-rate employees for rest and recovery periods and other nonproductive time separately from their piece-rate compensation.",
  },
  "CA Labor Code §2698": {
    citation: "CA Labor Code §2698",
    title: "Private Attorneys General Act (PAGA)",
    summary:
      "Allows aggrieved employees to file representative lawsuits to recover civil penalties for Labor Code violations, with 75% of penalties paid to the LWDA and 25% to employees.",
  },
  "CA Labor Code §515": {
    citation: "CA Labor Code §515",
    title: "Exempt Employee Salary and Duties",
    summary:
      "Establishes standard exempt professional/managerial criteria. Requires paying a salary at least twice the state minimum wage and meeting the primary duties test.",
  },
  "CA Labor Code §515.5": {
    citation: "CA Labor Code §515.5",
    title: "Computer Professional Exemption Requirements",
    summary:
      "Allows exemption for computer professionals earning above high CA-specific hourly or salary rate thresholds, performing highly specialized intellectual/creative duties.",
  },
  "CA Labor Code §245": {
    citation: "CA Labor Code §245",
    title: "Healthy Workplaces Healthy Families Act of 2014",
    summary:
      "Paid sick leave act guaranteeing sick leave accrual and usage rights for employees working in California for 30 or more days within a year.",
  },
  "CA Health & Safety Code §1276.4": {
    citation: "CA Health & Safety Code §1276.4",
    title: "Healthcare Mandatory Overtime Limits",
    summary:
      "Limits mandatory overtime for healthcare workers/nurses in high-acuity settings to protect patient safety and nursing staff wellness.",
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
