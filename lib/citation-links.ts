export function getCitationUrl(citation: string): string | null {
  if (!citation) return null;

  // CA Labor Code: CA Labor Code §510
  const caMatch = citation.match(/CA Labor Code §(\d+\.?\d*)/i);
  if (caMatch) {
    const section = caMatch[1];
    return `https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?lawCode=LAB&sectionNum=${section}`;
  }

  // FLSA: FLSA §206, §203(m)
  const flsaMatch = citation.match(/FLSA §([\d]+[\w().\-]*)/i);
  if (flsaMatch) {
    const section = encodeURIComponent(flsaMatch[1]);
    return `https://www.dol.gov/agencies/whd/flsa/section${section}`;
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

  // FLSA
  const flsaMatch = citation.match(/FLSA §([\d]+[\w().\-]*)/i);
  if (flsaMatch) {
    return { type: "FLSA", section: flsaMatch[1] };
  }

  return null;
}
