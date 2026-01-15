export function getCitationUrl(citation: string): string | null {
  if (!citation) return null;

  // CA Labor Code: CA Labor Code §510
  const caMatch = citation.match(/CA Labor Code §(\d+\.?\d*)/i);
  if (caMatch) {
    const section = caMatch[1];
    return `https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?lawCode=LAB&sectionNum=${section}`;
  }

  // NY Labor Law: NY Labor Law §650, §196-d
  const nyMatch = citation.match(/NY Labor Law §([\d]+[\w-]*)/i);
  if (nyMatch) {
    const section = nyMatch[1];
    return `https://www.nysenate.gov/legislation/laws/LAB/${section}`;
  }

  // FLSA: FLSA §206, §203(m)
  const flsaMatch = citation.match(/FLSA §([\d]+[\w().\-]*)/i);
  if (flsaMatch) {
    const section = encodeURIComponent(flsaMatch[1]);
    return `https://www.dol.gov/agencies/whd/flsa/section${section}`;
  }

  // India Acts: Minimum Wages Act, 1948
  const indiaMatch = citation.match(/(.+Act,?\s+\d{4})/i);
  if (indiaMatch) {
    return "https://labour.gov.in/";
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
  const nyMatch = citation.match(/NY Labor Law §([\d]+[\w-]*)/i);
  if (nyMatch) {
    return { type: "NY Labor Law", section: nyMatch[1] };
  }

  // FLSA
  const flsaMatch = citation.match(/FLSA §([\d]+[\w().\-]*)/i);
  if (flsaMatch) {
    return { type: "FLSA", section: flsaMatch[1] };
  }

  // India Acts
  const indiaMatch = citation.match(/(.+Act,?\s+\d{4})/i);
  if (indiaMatch) {
    return { type: "India Act", section: indiaMatch[1] };
  }

  return null;
}
