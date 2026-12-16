// Allow public content only. New routes stay private until deliberately added.
export function isPublicAnalyticsPath(path: string) {
  return /^\/(?:about|contact|privacy|terms|property-management|rental-management|(?:blog|rentals)(?:\/[a-z0-9-]+)?)?$/.test(path);
}
