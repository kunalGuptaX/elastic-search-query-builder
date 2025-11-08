/**
 * Core types for Elasticsearch Query Builder
 * Extracted and simplified from @elastic/search-ui
 */

export type SortDirection = "asc" | "desc" | "";

export type SortOption = {
  field: string;
  direction: SortDirection;
};

export type FilterType = "any" | "all" | "none";

export type FieldValue =
  | string
  | number
  | boolean
  | Array<string | number | boolean>;

export type FilterValueRange = {
  from?: FieldValue;
  to?: FieldValue;
  name: string;
};

export type FilterValue = FieldValue | FilterValueRange;

export type Filter = {
  field: string;
  type: FilterType;
  values: FilterValue[];
  persistent?: boolean;
};

export type FieldConfiguration = {
  snippet?: {
    size?: number;
    fallback?: boolean;
  };
  raw?: any;
};

export type SearchFieldConfiguration = {
  weight?: number;
};

export type FacetConfiguration = {
  type: "value" | "range";
  size?: number;
  ranges?: FilterValueRange[];
  center?: string;
  unit?: string;
  sort?: "count" | "value";
  direction?: "asc" | "desc";
  include?: string | string[];
  exclude?: string | string[];
};

export type RequestState = {
  current?: number;
  filters?: Filter[];
  resultsPerPage?: number;
  searchTerm?: string;
  sort?: SortOption[];
  sortList?: SortOption[]; // Alias for sort
  sortField?: string; // Deprecated
  sortDirection?: SortDirection; // Deprecated
};

export type QueryConfig = {
  facets?: Record<string, FacetConfiguration>;
  disjunctiveFacets?: string[];
  filters?: Filter[];
  result_fields?: Record<string, FieldConfiguration>;
  search_fields?: Record<string, SearchFieldConfiguration>;
  fuzziness?: boolean;
} & RequestState;

/**
 * Result set configuration for multi-result queries
 */
export type ResultSetConfig = {
  baseFilter?: Filter;
  resultsPerPage: number;
  current: number;
};

/**
 * Extended query config that supports multiple result sets
 */
export type MultiResultQueryConfig = Omit<QueryConfig, "current" | "resultsPerPage"> & {
  resultSets?: Record<string, ResultSetConfig>;
};

/**
 * Elasticsearch DSL types
 */
export type SearchSourceFilter = {
  includes?: string[];
  excludes?: string[];
};

export type QueryRangeValue = {
  gte?: string | number;
  lte?: string | number;
  gt?: string | number;
  lt?: string | number;
};

export type ESFilter = {
  term?: Record<string, FieldValue>;
  range?: Record<string, QueryRangeValue>;
  bool?: {
    should?: ESFilter[];
    must?: ESFilter[];
    must_not?: ESFilter[];
    filter?: ESFilter[];
  };
  geo_distance?: {
    distance: string;
    [field: string]: any;
  };
};

export type SearchRequest = {
  from?: number;
  size?: number;
  _source?: SearchSourceFilter | string[];
  query?: any;
  post_filter?: any;
  aggs?: Record<string, any>;
  highlight?: {
    fields: Record<string, object>;
  };
  sort?: any;
};

/**
 * Response metadata for multi-result queries
 */
export type MultiResultMetadata = {
  resultSets: Record<string, {
    aggregationKey: string;
    pagination: {
      current: number;
      resultsPerPage: number;
    };
  }>;
};
