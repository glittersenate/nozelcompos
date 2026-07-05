export function getCitationUrl(citation: string): string | null {
  if (!citation) return null;

  // CA Labor Code: CA Labor Code §510
  const caMatch = citation.match(/CA Labor Code §(\d+\.?\d*)/i);
  if (caMatch) {
    const section = caMatch[1];
    return `https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?lawCode=LAB&sectionNum=${section}`;
  }

  // NY Labor Law
  const nyMatch = citation.match(/NY Labor Law §(\d+)/i);
  if (nyMatch) {
    const section = nyMatch[1];
    return `https://www.nysenate.gov/legislation/laws/LAB/${section}`;
  }

  // Ohio Revised Code
  const ohMatch = citation.match(/(?:Ohio Rev\. Code|ORC) §([\d.]+)/i);
  if (ohMatch) {
    const section = ohMatch[1];
    return `https://codes.ohio.gov/ohio-revised-code/section-${section}`;
  }

  // PA Statutes
  const paMatch = citation.match(/(?:PA Minimum Wage Act|43 P\.S\.) §([\d.]+[\w()]*)/i);
  if (paMatch) {
    return `https://www.legis.state.pa.us/`;
  }

  // FLSA: FLSA §206, §203(m)
  const flsaMatch = citation.match(/FLSA §([\d]+[\w().\-]*)/i);
  if (flsaMatch) {
    const section = encodeURIComponent(flsaMatch[1]);
    return `https://www.dol.gov/agencies/whd/flsa/section${section}`;
  }

  // IWC Wage Order (broad check)
  if (
    /IWC\s+(?:Wage\s+)?Orders?\b/i.test(citation) ||
    /IWC\s+Order\s+No\./i.test(citation)
  ) {
    return "https://www.dir.ca.gov/iwc/wageorderindustries.htm";
  }

  // SF Admin Code
  if (/SF\s+Admin(?:\s+Code)?\s*(?:§\s*)?([\d\w.\-]+)|San\s+Francisco\s+Administrative\s+Code/i.test(citation)) {
    return "https://codelibrary.amlegal.com/codes/san_francisco/latest/sf_admin/0-0-0-1";
  }

  // LAMC
  if (/LAMC\s*(?:§\s*)?([\d\w.\-]+)|Los\s+Angeles\s+Municipal\s+Code/i.test(citation)) {
    return "https://codelibrary.amlegal.com/codes/los_angeles/latest/lamc/0-0-0-1";
  }

  // SJMC
  if (/SJMC\s*(?:§\s*)?([\d\w.\-]+)|San\s+Jose\s+Municipal\s+Code/i.test(citation)) {
    return "https://codelibrary.amlegal.com/codes/sanjose/latest/sanjose_cc/0-0-0-1";
  }

  // BMC
  if (/BMC\s*(?:§\s*)?([\d\w.\-]+)|Berkeley\s+Municipal\s+Code/i.test(citation)) {
    return "https://codelibrary.amlegal.com/codes/berkeley/latest/berkeley_ca/0-0-0-1";
  }

  // SMC
  if (/SMC\s*(?:§\s*)?([\d\w.\-]+)|Santa\s+Monica\s+Municipal\s+Code/i.test(citation)) {
    return "https://codelibrary.amlegal.com/codes/santamonica/latest/santamonica_ca/0-0-0-1";
  }

  // PMC
  if (/PMC\s*(?:§\s*)?([\d\w.\-]+)|Pasadena\s+Municipal\s+Code/i.test(citation)) {
    return "https://codelibrary.amlegal.com/codes/pasadena/latest/pasadena_ca/0-0-0-1";
  }

  // LBMC
  if (/LBMC\s*(?:§\s*)?([\d\w.\-]+)|Long\s+Beach\s+Municipal\s+Code/i.test(citation)) {
    return "https://codelibrary.amlegal.com/codes/longbeach/latest/longbeach_ca/0-0-0-1";
  }

  // EMC
  if (/EMC\s*(?:§\s*)?([\d\w.\-]+)|Emeryville\s+Municipal\s+Code/i.test(citation)) {
    return "https://codelibrary.amlegal.com/codes/emeryville/latest/emeryville_ca/0-0-0-1";
  }

  // Log unmapped citations for future enhancement
  console.warn(`Unmapped citation pattern: ${citation}`);
  return null;
}

export function getCitationSearchUrl(citation: string): string {
  return `https://www.google.com/search?q=site:.gov+"${encodeURIComponent(
    citation
  )}"`;
}

export function parseCitationCode(
  citation: string
): { type: string; section: string } | null {
  // CA Labor Code
  const caMatch = citation.match(/CA Labor Code §(\d+\.?\d*)/i);
  if (caMatch) {
    return { type: "CA Labor Code", section: caMatch[1] };
  }

  // NY Labor Law
  const nyMatch = citation.match(/NY Labor Law §(\d+)/i);
  if (nyMatch) {
    return { type: "NY Labor Law", section: nyMatch[1] };
  }

  // Ohio Revised Code
  const ohMatch = citation.match(/(?:Ohio Rev\. Code|ORC) §([\d.]+)/i);
  if (ohMatch) {
    return { type: "Ohio Revised Code", section: ohMatch[1] };
  }

  // PA Statutes
  const paMatch = citation.match(/(?:PA Minimum Wage Act|43 P\.S\.) §([\d.]+[\w()]*)/i);
  if (paMatch) {
    return { type: "PA Statutes", section: paMatch[1] };
  }

  // FLSA
  const flsaMatch = citation.match(/FLSA §([\d]+[\w().\-]*)/i);
  if (flsaMatch) {
    return { type: "FLSA", section: flsaMatch[1] };
  }

  // IWC Wage Order
  const iwcMatch = citation.match(/IWC\s+(?:Wage\s+)?Orders?(?:\s+No\.)?\s*(?:§\s*)?([\d\w.,\s§()\-]+)/i);
  if (iwcMatch) {
    return { type: "IWC Wage Order", section: iwcMatch[1].trim() };
  }

  // SF Admin Code
  const sfMatch = citation.match(/SF\s+Admin(?:\s+Code)?\s*(?:§\s*)?([\d\w.\-]+)|San\s+Francisco\s+Administrative\s+Code/i);
  if (sfMatch) {
    return { type: "SF Admin Code", section: sfMatch[1] || "general" };
  }

  // LAMC
  const lamcMatch = citation.match(/LAMC\s*(?:§\s*)?([\d\w.\-]+)|Los\s+Angeles\s+Municipal\s+Code/i);
  if (lamcMatch) {
    return { type: "LAMC", section: lamcMatch[1] || "general" };
  }

  // SJMC
  const sjmcMatch = citation.match(/SJMC\s*(?:§\s*)?([\d\w.\-]+)|San\s+Jose\s+Municipal\s+Code/i);
  if (sjmcMatch) {
    return { type: "SJMC", section: sjmcMatch[1] || "general" };
  }

  // BMC
  const bmcMatch = citation.match(/BMC\s*(?:§\s*)?([\d\w.\-]+)|Berkeley\s+Municipal\s+Code/i);
  if (bmcMatch) {
    return { type: "BMC", section: bmcMatch[1] || "general" };
  }

  // SMC
  const smcMatch = citation.match(/SMC\s*(?:§\s*)?([\d\w.\-]+)|Santa\s+Monica\s+Municipal\s+Code/i);
  if (smcMatch) {
    return { type: "SMC", section: smcMatch[1] || "general" };
  }

  // PMC
  const pmcMatch = citation.match(/PMC\s*(?:§\s*)?([\d\w.\-]+)|Pasadena\s+Municipal\s+Code/i);
  if (pmcMatch) {
    return { type: "PMC", section: pmcMatch[1] || "general" };
  }

  // LBMC
  const lbmcMatch = citation.match(/LBMC\s*(?:§\s*)?([\d\w.\-]+)|Long\s+Beach\s+Municipal\s+Code/i);
  if (lbmcMatch) {
    return { type: "LBMC", section: lbmcMatch[1] || "general" };
  }

  // EMC
  const emcMatch = citation.match(/EMC\s*(?:§\s*)?([\d\w.\-]+)|Emeryville\s+Municipal\s+Code/i);
  if (emcMatch) {
    return { type: "EMC", section: emcMatch[1] || "general" };
  }

  return null;
}
