export const CA_WAGE_ORDERS: Record<string, number> = {
  manufacturing: 1,
  tech: 4, 
  professional: 4, 
  office: 4,
  hospitality: 5, 
  hotel: 5, 
  restaurant: 5,
  retail: 7, 
  mercantile: 7,
  transportation: 9,
  agriculture: 14, 
  agricultural: 14,
  domestic: 15, 
  domestic_workers: 15,
  construction: 16,
};

export function getWageOrder(industry: string | undefined): number {
  if (!industry) return 4;
  const cleaned = industry.trim().toLowerCase();
  
  // Try exact lookup first
  if (CA_WAGE_ORDERS[cleaned] !== undefined) {
    return CA_WAGE_ORDERS[cleaned];
  }
  
  // Try substring matching
  for (const [key, value] of Object.entries(CA_WAGE_ORDERS)) {
    if (cleaned.includes(key)) {
      return value;
    }
  }
  
  return 4;
}
