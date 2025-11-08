import type {
  Filter,
  FilterValue,
  FilterValueRange,
  FacetConfiguration,
  ESFilter,
  QueryRangeValue,
  FieldValue
} from "./types";
import { isRangeFilter, isValidDateString } from "./utils";

/**
 * Map filter types to Elasticsearch bool query types
 */
const mapFilterTypeToBoolType: Record<
  Filter["type"],
  "should" | "filter" | "must_not"
> = {
  any: "should",   // OR logic
  all: "filter",   // AND logic
  none: "must_not" // NOT logic
};

/**
 * Transform a range filter value to Elasticsearch range query format
 */
const transformRangeFilterValue = (
  value: FilterValueRange
): QueryRangeValue => {
  const result: QueryRangeValue = {};

  if ("from" in value && value.from !== undefined) {
    result.gte = isValidDateString(value.from)
      ? (value.from as string | number)
      : Number(value.from);
  }

  if ("to" in value && value.to !== undefined) {
    result.lte = isValidDateString(value.to)
      ? (value.to as string | number)
      : Number(value.to);
  }

  return result;
};

/**
 * Transform a filter value (either term or range) to Elasticsearch query format
 */
const transformFilterValue =
  (field: string) =>
  (value: FilterValue): ESFilter => {
    if (isRangeFilter(value)) {
      return {
        range: {
          [field]: transformRangeFilterValue(value)
        }
      };
    }

    return {
      term: {
        [field]: value
      }
    };
  };

/**
 * Get the bool type for a filter based on its type
 */
export const getBoolTypeByFilterType = (type: Filter["type"] = "all") =>
  mapFilterTypeToBoolType[type];

/**
 * Transform a filter to Elasticsearch DSL
 */
export const transformFilter = (filter: Filter): ESFilter => {
  const boolType = getBoolTypeByFilterType(filter.type);

  return {
    bool: {
      [boolType]: filter.values.map(transformFilterValue(filter.field))
    }
  };
};

/**
 * Transform a facet filter to Elasticsearch DSL
 * This handles special cases like geo-distance for range facets with center
 */
export const transformFacet = (
  filter: Filter,
  facetConfiguration: FacetConfiguration | undefined
): ESFilter | undefined => {
  if (!facetConfiguration) {
    throw new Error(
      `Facet configuration for ${filter.field} not found in facet configuration`
    );
  }

  const boolType = getBoolTypeByFilterType(filter.type);

  // Value facets (simple term filters)
  if (facetConfiguration.type === "value") {
    return transformFilter(filter);
  }

  // Range facets without geo-distance
  if (facetConfiguration.type === "range" && !facetConfiguration.center) {
    return {
      bool: {
        [boolType]: filter.values.map((value) => {
          const range = isRangeFilter(value)
            ? value
            : // Backward compatibility: find range by name from facet configuration
              facetConfiguration.ranges?.find((range) =>
                typeof value === "object" && "name" in value
                  ? range.name === value.name
                  : range.name === value
              );

          if (!range) {
            throw new Error(
              `Range for ${filter.field} with value ${value} not found in facet configuration`
            );
          }

          return transformFilterValue(filter.field)(range);
        })
      }
    };
  }

  // Geo-distance range facets
  if (facetConfiguration.type === "range" && facetConfiguration.center) {
    return {
      bool: {
        [boolType]: (filter.values as FilterValueRange[]).map((value) => {
          const range = facetConfiguration.ranges?.find((range) =>
            typeof value === "object" && "name" in value
              ? range.name === value.name
              : range.name === value
          );

          return {
            bool: {
              ...(range?.from
                ? {
                    must_not: [
                      {
                        geo_distance: {
                          distance: range.from + facetConfiguration.unit!,
                          [filter.field]: facetConfiguration.center
                        }
                      }
                    ]
                  }
                : {}),
              ...(range?.to
                ? {
                    must: [
                      {
                        geo_distance: {
                          distance: range.to + facetConfiguration.unit!,
                          [filter.field]: facetConfiguration.center
                        }
                      }
                    ]
                  }
                : {})
            }
          };
        })
      }
    };
  }

  return undefined;
};

/**
 * Transform a facet configuration to Elasticsearch aggregations
 */
export const transformFacetToAggs = (
  facetKey: string,
  facetConfiguration: FacetConfiguration
): any => {
  // Value facets (terms aggregation)
  if (facetConfiguration.type === "value") {
    const orderMap = {
      count: { _count: facetConfiguration.direction || "desc" },
      value: { _key: facetConfiguration.direction || "asc" }
    };

    return {
      terms: {
        field: facetKey,
        size: facetConfiguration.size || 20,
        order: orderMap[facetConfiguration.sort || "count"],
        include: facetConfiguration.include,
        exclude: facetConfiguration.exclude
      }
    };
  }

  // Range facets without geo-distance (filters aggregation)
  if (facetConfiguration.type === "range" && !facetConfiguration.center) {
    return {
      filters: {
        filters: facetConfiguration.ranges?.reduce(
          (acc, range) => ({
            ...acc,
            [range.name]: transformFilterValue(facetKey)(range)
          }),
          {}
        )
      }
    };
  }

  // Geo-distance range facets
  if (facetConfiguration.type === "range" && facetConfiguration.center) {
    return {
      geo_distance: {
        field: facetKey,
        origin: facetConfiguration.center,
        unit: facetConfiguration.unit,
        keyed: true,
        ranges: facetConfiguration.ranges?.map((range) => ({
          key: range.name,
          ...(range.from && { from: Number(range.from) }),
          ...(range.to && { to: Number(range.to) })
        }))
      }
    };
  }

  return {};
};
