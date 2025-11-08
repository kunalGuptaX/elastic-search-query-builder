import type { FilterValue, FilterValueRange, SearchFieldConfiguration } from "./types";

/**
 * Regex to match Elasticsearch date math expressions
 * Examples: now, now-1d, 2020-01-01||+1y/d
 */
const elasticRelativeDateRegex =
  /^(?:now|\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z?)?\|\|)(?:[+-]\d[yMwdhHms])?(?:\/[yMwdhHms])?$/;

export const isDateMathString = (dateString: string): boolean =>
  !!dateString.match(elasticRelativeDateRegex);

export const isValidDateString = (dateString: unknown): boolean =>
  typeof dateString === "string" &&
  (isDateMathString(dateString) || !isNaN(Date.parse(dateString)));

export const isRangeFilter = (
  filterValue: FilterValue
): filterValue is FilterValueRange =>
  typeof filterValue === "object" &&
  filterValue !== null &&
  ("from" in filterValue || "to" in filterValue);

/**
 * Converts search fields configuration to weighted field names
 * Example: { title: { weight: 3 }, description: {} } -> ["title^3", "description^1"]
 */
export const getQueryFields = (
  searchFields: Record<string, SearchFieldConfiguration> = {}
): string[] =>
  Object.entries(searchFields).map(
    ([fieldKey, fieldConfiguration]) =>
      `${fieldKey}^${fieldConfiguration.weight || 1}`
  );

/**
 * Deep merge two objects, merging nested objects and concatenating arrays
 */
export const deepMergeObjects = (
  target: Record<string, unknown> | null,
  source: Record<string, unknown> | null
): Record<string, unknown> | null => {
  if (!target && !source) {
    return null;
  }

  if (!target || Object.keys(target).length === 0) {
    return { ...source };
  }

  if (!source || Object.keys(source).length === 0) {
    return { ...target };
  }

  const result = { ...target };

  for (const key in source) {
    if (source[key] && typeof source[key] === "object") {
      if (Array.isArray(source[key])) {
        result[key] = [
          ...(Array.isArray(result[key]) ? (result[key] as unknown[]) : []),
          ...(source[key] as unknown[])
        ];
      } else {
        result[key] = deepMergeObjects(
          (result[key] as Record<string, unknown>) || {},
          source[key] as Record<string, unknown>
        );
      }
    } else {
      result[key] = source[key];
    }
  }

  return result;
};
