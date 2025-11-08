import type {
  RequestState,
  QueryConfig,
  MultiResultQueryConfig,
  SearchRequest,
  Filter
} from "./types";
import {
  transformFilter,
  transformFacet,
  transformFacetToAggs
} from "./filterTransformer";
import { deepMergeObjects, getQueryFields } from "./utils";

export type QueryExtensions = {
  query?: (query: SearchRequest["query"]) => SearchRequest["query"];
  aggs?: (aggs: SearchRequest["aggs"]) => SearchRequest["aggs"];
  postFilter?: (postFilter: SearchRequest["post_filter"]) => SearchRequest["post_filter"];
  highlight?: (highlight: SearchRequest["highlight"]) => SearchRequest["highlight"];
  sort?: (sort: SearchRequest["sort"]) => SearchRequest["sort"];
  source?: (source: SearchRequest["_source"]) => SearchRequest["_source"];
  request?: (request: SearchRequest) => SearchRequest;
};

export class QueryBuilder {
  protected query: SearchRequest = {
    size: 0,
    _source: {
      includes: []
    }
  };

  constructor(
    protected readonly state: RequestState,
    protected readonly queryConfig: QueryConfig,
    protected readonly extensions?: QueryExtensions
  ) {}

  /**
   * Build the complete Elasticsearch query
   * Automatically applies extensions if provided in constructor
   */
  build(): SearchRequest {
    this.setPagination(this.state.current, this.state.resultsPerPage);
    this.setSourceFields(Object.keys(this.queryConfig.result_fields || {}));
    this.setSort(this.buildSort());
    this.setHighlight(this.buildHighlight());
    this.setAggregations(this.buildAggregations());
    this.setPostFilter(this.buildPostFilter());
    this.setQuery(this.buildQuery());

    // Apply extensions if provided
    if (this.extensions) {
      this.applyExtensions(this.extensions);
    }

    return this.query;
  }

  /**
   * Apply extensions to the query
   */
  protected applyExtensions(extensions: QueryExtensions): void {
    if (extensions.query) {
      this.query.query = extensions.query(this.query.query);
    }
    if (extensions.aggs) {
      this.query.aggs = extensions.aggs(this.query.aggs);
    }
    if (extensions.postFilter) {
      this.query.post_filter = extensions.postFilter(this.query.post_filter);
    }
    if (extensions.highlight) {
      this.query.highlight = extensions.highlight(this.query.highlight);
    }
    if (extensions.sort) {
      this.query.sort = extensions.sort(this.query.sort);
    }
    if (extensions.source) {
      this.query._source = extensions.source(this.query._source);
    }
    if (extensions.request) {
      this.query = extensions.request(this.query);
    }
  }

  /**
   * Extend the query with custom modifications
   * Useful for adding custom filters, boosting, etc.
   *
   * @example
   * const builder = new QueryBuilder(state, config);
   * const query = builder.buildWithExtensions({
   *   query: (existingQuery) => ({
   *     ...existingQuery,
   *     bool: {
   *       ...existingQuery?.bool,
   *       filter: [
   *         ...(existingQuery?.bool?.filter || []),
   *         { term: { status: 'active' } }
   *       ]
   *     }
   *   })
   * });
   */
  buildWithExtensions(extensions: {
    query?: (query: SearchRequest["query"]) => SearchRequest["query"];
    aggs?: (aggs: SearchRequest["aggs"]) => SearchRequest["aggs"];
    postFilter?: (postFilter: SearchRequest["post_filter"]) => SearchRequest["post_filter"];
    highlight?: (highlight: SearchRequest["highlight"]) => SearchRequest["highlight"];
    sort?: (sort: SearchRequest["sort"]) => SearchRequest["sort"];
    source?: (source: SearchRequest["_source"]) => SearchRequest["_source"];
  }): SearchRequest {
    // Build base query
    const baseQuery = this.build();

    // Apply extensions
    if (extensions.query) {
      baseQuery.query = extensions.query(baseQuery.query);
    }
    if (extensions.aggs) {
      baseQuery.aggs = extensions.aggs(baseQuery.aggs);
    }
    if (extensions.postFilter) {
      baseQuery.post_filter = extensions.postFilter(baseQuery.post_filter);
    }
    if (extensions.highlight) {
      baseQuery.highlight = extensions.highlight(baseQuery.highlight);
    }
    if (extensions.sort) {
      baseQuery.sort = extensions.sort(baseQuery.sort);
    }
    if (extensions.source) {
      baseQuery._source = extensions.source(baseQuery._source);
    }

    return baseQuery;
  }

  /**
   * Get the raw query object for manual modification
   * Use this if you need full control over the query structure
   *
   * @example
   * const builder = new QueryBuilder(state, config);
   * const query = builder.build();
   *
   * // Manually modify the query
   * query.query.bool.filter = [
   *   ...(query.query.bool.filter || []),
   *   { term: { status: 'active' } }
   * ];
   *
   * // Use modified query
   * const results = await client.search({ index: 'my-index', body: query });
   */
  getRawQuery(): SearchRequest {
    return this.query;
  }

  /**
   * Set pagination (from/size)
   */
  protected setPagination(
    current: number | undefined,
    size: number | undefined
  ): void {
    if (current && size) {
      this.query.from = (current - 1) * size;
      this.query.size = size;
    }
  }

  /**
   * Set source fields to return
   */
  protected setSourceFields(fields: string[] = []): void {
    if (this.query._source && typeof this.query._source === "object") {
      this.query._source.includes = fields;
    }
  }

  /**
   * Set sort configuration
   */
  protected setSort(sort: SearchRequest["sort"]): void {
    this.query.sort = sort;
  }

  /**
   * Set highlight configuration
   */
  protected setHighlight(highlight: SearchRequest["highlight"] | null): void {
    if (highlight) {
      this.query.highlight = highlight;
    }
  }

  /**
   * Set aggregations
   */
  protected setAggregations(aggregations: SearchRequest["aggs"] | null): void {
    if (aggregations) {
      this.query.aggs = aggregations;
    }
  }

  /**
   * Set post filter
   */
  protected setPostFilter(postFilter: SearchRequest["post_filter"] | null): void {
    if (postFilter) {
      this.query.post_filter = postFilter;
    }
  }

  /**
   * Set main query
   */
  protected setQuery(query: SearchRequest["query"] | null): void {
    if (query) {
      this.query.query = query;
    }
  }

  /**
   * Build sort configuration from state
   */
  protected buildSort(): SearchRequest["sort"] {
    // Use new sort format
    const sortList = this.state.sort || this.state.sortList;
    if (sortList?.length) {
      return sortList
        .filter((s) => s.direction)
        .map(({ field, direction }) => ({
          [field]: direction || "desc"
        }));
    }

    // Fallback to deprecated format
    if (this.state.sortField && this.state.sortDirection) {
      return { [this.state.sortField]: this.state.sortDirection };
    }

    return "_score";
  }

  /**
   * Build highlight configuration for snippet fields
   */
  protected buildHighlight(): SearchRequest["highlight"] | null {
    const highlightFields = Object.entries(
      this.queryConfig.result_fields || {}
    ).reduce<Record<string, object>>((acc, [fieldKey, fieldConfiguration]) => {
      if (fieldConfiguration.snippet) {
        acc[fieldKey] = {};
      }
      return acc;
    }, {});

    return Object.keys(highlightFields).length > 0
      ? { fields: highlightFields }
      : null;
  }

  /**
   * Build aggregations for facets
   * Supports disjunctive facets (OR behavior)
   */
  protected buildAggregations(): SearchRequest["aggs"] | null {
    if (
      !this.queryConfig.facets ||
      !Object.keys(this.queryConfig.facets).length
    ) {
      return null;
    }

    const hasSelectedFilters = this.state.filters?.some(
      (selectedFilter) =>
        !this.queryConfig.filters?.find(
          (baseFilter) => baseFilter.field === selectedFilter.field
        )
    );

    return Object.entries(this.queryConfig.facets).reduce(
      (acc, [facetKey, facetConfiguration]) => {
        const isDisjunctive =
          this.queryConfig.disjunctiveFacets?.includes(facetKey);

        if (isDisjunctive && hasSelectedFilters) {
          // Disjunctive facet: exclude its own filters from aggregation
          acc[`facet_bucket_${facetKey}`] = {
            aggs: {
              [facetKey]: transformFacetToAggs(facetKey, facetConfiguration)
            },
            filter: {
              bool: {
                must: this.getFacetFilters()
                  .filter((filter) => filter.field !== facetKey)
                  .map((filter) =>
                    transformFacet(
                      filter,
                      this.queryConfig.facets?.[filter.field]
                    )
                  )
              }
            }
          };
        } else {
          // Regular facet: include all filters
          acc.facet_bucket_all.aggs = {
            ...acc.facet_bucket_all.aggs,
            [facetKey]: transformFacetToAggs(facetKey, facetConfiguration)
          };
        }
        return acc;
      },
      {
        facet_bucket_all: {
          aggs: {} as Record<string, any>,
          filter: this.buildPostFilter() || { bool: { must: [] } }
        }
      } as Record<string, any>
    );
  }

  /**
   * Build post filter from facet filters
   */
  protected buildPostFilter(): SearchRequest["post_filter"] | null {
    const postFilter = this.getFacetFilters()
      .map((filter) =>
        transformFacet(filter, this.queryConfig.facets?.[filter.field])
      )
      .filter((filter) => !!filter);

    return postFilter?.length ? { bool: { must: postFilter } } : null;
  }

  /**
   * Build main query (search + filters)
   */
  protected buildQuery(): SearchRequest["query"] | null {
    const filtersDsl = this.buildQueryDslFilters();
    const searchDsl = this.buildSearchDslQuery();

    return deepMergeObjects(
      searchDsl as Record<string, unknown>,
      filtersDsl
    ) as SearchRequest["query"];
  }

  /**
   * Build search query from search term
   */
  protected buildSearchDslQuery(): Record<string, unknown> | null {
    const searchQuery = this.state.searchTerm;

    if (!searchQuery) {
      return null;
    }

    const fields = getQueryFields(this.queryConfig.search_fields);

    return {
      bool: {
        must: [
          {
            bool: {
              minimum_should_match: 1,
              should: [
                {
                  multi_match: {
                    query: searchQuery,
                    fields: fields,
                    type: "best_fields",
                    operator: "and",
                    fuzziness: this.queryConfig.fuzziness ? "AUTO" : undefined
                  }
                },
                {
                  multi_match: {
                    query: searchQuery,
                    fields: fields,
                    type: "cross_fields"
                  }
                },
                {
                  multi_match: {
                    query: searchQuery,
                    fields: fields,
                    type: "phrase"
                  }
                },
                {
                  multi_match: {
                    query: searchQuery,
                    fields: fields,
                    type: "phrase_prefix"
                  }
                }
              ]
            }
          }
        ]
      }
    };
  }

  /**
   * Build filters for the main query (non-facet filters)
   */
  protected buildQueryDslFilters(): Record<string, unknown> | null {
    const filters = this.getQueryFilters().map(transformFilter);

    if (!filters.length) {
      return null;
    }

    return {
      bool: { filter: filters }
    };
  }

  /**
   * Get filters that correspond to facets
   */
  protected getFacetFilters(): Filter[] {
    return (this.state.filters || []).filter(
      (filter) => this.queryConfig.facets?.[filter.field]
    );
  }

  /**
   * Get filters that don't correspond to facets (including base filters)
   */
  protected getQueryFilters(): Filter[] {
    // Exclude facet filters from query filters, but always include base filters
    return (this.state.filters || [])
      .filter((filter) => !this.queryConfig.facets?.[filter.field])
      .concat(this.queryConfig.filters || []);
  }
}

/**
 * Multi-result query builder
 * Generates a single Elasticsearch query that returns multiple result sets
 */
export class MultiResultQueryBuilder extends QueryBuilder {
  constructor(
    protected readonly state: RequestState,
    protected readonly queryConfig: MultiResultQueryConfig,
    extensions?: QueryExtensions
  ) {
    super(state, queryConfig as QueryConfig, extensions);
  }

  /**
   * Build query with multiple result sets
   * Each result set is returned in a separate aggregation bucket
   * Automatically applies extensions if provided in constructor
   */
  build(): SearchRequest {
    // Build base query without pagination
    this.setSourceFields(Object.keys(this.queryConfig.result_fields || {}));
    this.setSort(this.buildSort());
    this.setHighlight(this.buildHighlight());

    // Build aggregations with result sets
    const baseAggs = this.buildAggregations() || {};
    const resultSetAggs = this.buildResultSetAggregations();

    this.setAggregations({
      ...baseAggs,
      ...resultSetAggs
    });

    this.setPostFilter(this.buildPostFilter());
    this.setQuery(this.buildQuery());

    // Set size to 0 since we're getting results from aggregations
    this.query.size = 0;

    // Apply extensions if provided
    if (this.extensions) {
      this.applyExtensions(this.extensions);
    }

    return this.query;
  }

  /**
   * Build aggregations for each result set
   */
  protected buildResultSetAggregations(): Record<string, any> {
    if (!this.queryConfig.resultSets) {
      return {};
    }

    return Object.entries(this.queryConfig.resultSets).reduce(
      (acc, [resultSetKey, resultSetConfig]) => {
        acc[`result_set_${resultSetKey}`] = {
          filter: resultSetConfig.baseFilter
            ? transformFilter(resultSetConfig.baseFilter)
            : { match_all: {} },
          aggs: {
            results: {
              top_hits: {
                from: (resultSetConfig.current - 1) * resultSetConfig.resultsPerPage,
                size: resultSetConfig.resultsPerPage,
                sort: this.buildSort(),
                _source: this.query._source
              }
            },
            total_count: {
              cardinality: {
                field: "_id"
              }
            }
          }
        };
        return acc;
      },
      {} as Record<string, any>
    );
  }
}
