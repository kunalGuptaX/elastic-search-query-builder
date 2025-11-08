/**
 * Elasticsearch Query Builder
 * A lightweight query builder extracted from @elastic/search-ui
 *
 * This library provides a simple way to build Elasticsearch DSL queries
 * from a high-level configuration, compatible with @elastic/elasticsearch
 */

export { QueryBuilder, MultiResultQueryBuilder } from "./QueryBuilder";
export type { QueryExtensions } from "./QueryBuilder";
export {
  transformFilter,
  transformFacet,
  transformFacetToAggs
} from "./filterTransformer";
export {
  getQueryFields,
  deepMergeObjects,
  isRangeFilter,
  isValidDateString,
  isDateMathString
} from "./utils";

export type {
  // Core types
  RequestState,
  QueryConfig,
  MultiResultQueryConfig,
  Filter,
  FilterType,
  FilterValue,
  FilterValueRange,
  FieldValue,

  // Configuration types
  FacetConfiguration,
  FieldConfiguration,
  SearchFieldConfiguration,
  ResultSetConfig,

  // Sort types
  SortOption,
  SortDirection,

  // Elasticsearch DSL types
  SearchRequest,
  ESFilter,
  QueryRangeValue,
  SearchSourceFilter,

  // Metadata
  MultiResultMetadata
} from "./types";
