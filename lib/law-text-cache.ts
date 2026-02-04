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
  "NY Labor Law §195(3)": {
    citation: "NY Labor Law §195(3)",
    title: "Wage Theft Prevention Act (WTPA) - Paystub Requirements",
    summary:
      "Detailed wage statements required. Must include: rates, hours, gross/net pay, deductions, allowances. $250-$5,000 per violation.",
  },
  "CA Labor Code §221": {
    citation: "CA Labor Code §221",
    title: "Prohibition on Wage Deductions",
    summary:
      "Illegal for employer to collect or receive wages already paid. No deductions for cash shortages, breakage, losses.",
  },
  "NY Labor Law §193": {
    citation: "NY Labor Law §193",
    title: "Deductions from Wages",
    summary:
      "Deductions allowed only: required by law, for employee benefit with written authorization, or expressly authorized in writing.",
  },
  "FLSA §203(m) Tip Pooling": {
    citation: "FLSA §203(m)",
    title: "Tip Credit and Tip Pooling Rules",
    summary:
      "Managers and supervisors cannot participate in tip pools. Tips belong to employees. Violations = full reimbursement + liquidated damages.",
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
  "NY Labor Law §196-b": {
    citation: "NY Labor Law §196-b",
    title: "Paid Sick Leave (NY)",
    summary:
      "1 hour per 30 hours worked. 40-56 hours depending on employer size. No retaliation. Detailed notice requirements.",
  },
  "CA Labor Code §857": {
    citation: "CA Labor Code §857",
    title: "Agricultural Worker Overtime",
    summary:
      "Overtime after 40 hours/week or 8.5 hours/day (fully phased in). Agricultural workers have same OT rights as other workers.",
  },
  "NY Labor Law §2(4)": {
    citation: "NY Labor Law §2(4)",
    title: "Farmworker Overtime Threshold",
    summary:
      "Farm laborers receive overtime after 60 hours/week. Lower than standard 40-hour threshold.",
  },
  "CA Wage Order 15": {
    citation: "CA Wage Order 15",
    title: "Domestic Worker Protections (CA)",
    summary:
      "Live-out: OT after 9 hrs/day or 45 hrs/week. Live-in: different rules. Written agreements required.",
  },
  "NY Domestic Workers Bill of Rights": {
    citation: "NY Domestic Workers Bill of Rights",
    title: "Domestic Worker Protections (NY)",
    summary:
      "OT after 40 hrs/week (live-out) or 44 hrs/week (live-in). Rest days, meal breaks, and anti-discrimination protections.",
  },
  "FLSA §203(l)": {
    citation: "FLSA §203(l)",
    title: "Oppressive Child Labor Prohibitions",
    summary:
      "Under 14: prohibited except limited exceptions. 14-15: restricted hours, no hazardous work. 16-17: no hazardous occupations. Violations = $10,000+ penalties.",
  },
  "29 CFR 570": {
    citation: "29 CFR 570",
    title: "Child Labor Regulations",
    summary:
      "Detailed hour restrictions and hazardous occupation orders. School week: 18 hrs max (14-15). Work permits required in many states.",
  },
  "DOL Opinion FLSA2018-27": {
    citation: "DOL Opinion FLSA2018-27",
    title: "80/20 Rule for Tipped Employees",
    summary:
      "Tipped workers: <20% of time on non-tipped duties. Exceeding = must pay full minimum wage for excess time. Side work limitations.",
  },
  "CA Labor Code §201-203": {
    citation: "CA Labor Code §201-203",
    title: "Final Wage Payment Timing",
    summary:
      "Fired: immediately. Quit with <72hrs notice: 72 hours. Quit with 72hrs+ notice: last day. Waiting time penalty: 1 day wages × days late (max 30).",
  },
  "NY Labor Law §191": {
    citation: "NY Labor Law §191",
    title: "Pay Frequency Requirements",
    summary:
      "Manual workers: weekly. Non-manual: semi-monthly minimum. Specific pay day requirements by industry.",
  },
  "CA Labor Code §204": {
    citation: "CA Labor Code §204",
    title: "Payment Frequency (CA)",
    summary:
      "Semi-monthly minimum. Specific timing for different employee types. Monthly prohibited for most workers.",
  },
  "NY Labor Law §198-c": {
    citation: "NY Labor Law §198-c",
    title: "Prohibition on Uniform/Tool Charges",
    summary:
      "Employers cannot require employees to pay for uniforms, tools, or equipment needed for work. Full reimbursement required.",
  },
  "CA Labor Code §511": {
    citation: "CA Labor Code §511",
    title: "Alternative Workweek Schedules",
    summary:
      "4×10 or other schedules require 2/3 secret ballot employee vote + DLSE filing. Without proper election: standard OT rules apply.",
  },
  "29 CFR §778.114": {
    citation: "29 CFR §778.114",
    title: "Fluctuating Workweek Method",
    summary:
      "Fixed salary ÷ hours worked = regular rate. OT at 0.5× regular rate. Requires: fixed salary, hours fluctuate, written agreement. Many states prohibit.",
  },
  "CA Labor Code §1182.14": {
    citation: "CA Labor Code §1182.14",
    title: "Healthcare Worker Overtime Limits (CA)",
    summary:
      "Cannot require >12 hrs/day or 80 hrs/2 weeks except emergencies. Patient safety protections. Nurses' rights.",
  },
  "NY Labor Law §167": {
    citation: "NY Labor Law §167",
    title: "Healthcare Facility Staffing (NY)",
    summary:
      "Cannot mandate >16 consecutive hours except emergencies. Healthcare worker protections. Penalties for violations.",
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
  "FMLA 29 USC §2601": {
    citation: "Family and Medical Leave Act",
    title: "Federal Family and Medical Leave",
    summary:
      "12 weeks unpaid protected leave. Employers 50+ employees. Qualifying events: childbirth, adoption, serious health, military family. Job protection + benefits continuation.",
  },
  "FLSA §211(c)": {
    citation: "FLSA §211(c)",
    title: "Recordkeeping Requirements",
    summary:
      "Employers must maintain accurate time and pay records. 3-year retention. Falsification = criminal penalties + liquidated damages.",
  },
  "29 CFR 516": {
    citation: "29 CFR 516",
    title: "Records to be Kept by Employers",
    summary:
      "Detailed employee records: personal info, hours worked, wages paid, deductions. Time-rounding must be neutral. No systematic bias.",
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
