/**
 * Examples showing how to extend and customize queries
 */

import { QueryBuilder, MultiResultQueryBuilder } from "../src";
import type { RequestState, QueryConfig } from "../src";

// ========================================
// Example 1: Adding Custom Filters to Query
// ========================================

function example1_AddCustomFilters() {
  console.log("Example 1: Adding Custom Filters");

  const builder = new QueryBuilder(
    {
      searchTerm: "laptop",
      current: 1,
      resultsPerPage: 20
    },
    {
      search_fields: { title: { weight: 3 } },
      result_fields: { title: { raw: {} } }
    }
  );

  // Method 1: Using buildWithExtensions
  const queryWithExtensions = builder.buildWithExtensions({
    query: (existingQuery) => {
      if (!existingQuery) return existingQuery;

      return {
        ...existingQuery,
        bool: {
          ...existingQuery.bool,
          filter: [
            ...(existingQuery.bool?.filter || []),
            // Add custom filters
            { term: { status: "active" } },
            { term: { visibility: "public" } },
            { range: { price: { gte: 100, lte: 1000 } } }
          ]
        }
      };
    }
  });

  console.log("Query with custom filters:", JSON.stringify(queryWithExtensions.query, null, 2));
  return queryWithExtensions;
}

// ========================================
// Example 2: Modifying Aggregations
// ========================================

function example2_ModifyAggregations() {
  console.log("\nExample 2: Modifying Aggregations");

  const builder = new QueryBuilder(
    {
      searchTerm: "laptop",
      current: 1,
      resultsPerPage: 20
    },
    {
      search_fields: { title: { weight: 3 } },
      result_fields: { title: { raw: {} } },
      facets: {
        category: { type: "value", size: 10 }
      }
    }
  );

  const queryWithCustomAggs = builder.buildWithExtensions({
    aggs: (existingAggs) => {
      return {
        ...existingAggs,
        // Add custom aggregations
        price_stats: {
          stats: {
            field: "price"
          }
        },
        avg_rating: {
          avg: {
            field: "rating"
          }
        },
        date_histogram: {
          date_histogram: {
            field: "created_at",
            calendar_interval: "month"
          }
        }
      };
    }
  });

  console.log("Aggregations:", JSON.stringify(queryWithCustomAggs.aggs, null, 2));
  return queryWithCustomAggs;
}

// ========================================
// Example 3: Adding Function Score Boosting
// ========================================

function example3_FunctionScoreBoosting() {
  console.log("\nExample 3: Adding Function Score Boosting");

  const builder = new QueryBuilder(
    {
      searchTerm: "laptop",
      current: 1,
      resultsPerPage: 20
    },
    {
      search_fields: { title: { weight: 3 }, description: {} },
      result_fields: { title: { raw: {} } }
    }
  );

  const queryWithBoosting = builder.buildWithExtensions({
    query: (existingQuery) => {
      // Wrap existing query in function_score for custom boosting
      return {
        function_score: {
          query: existingQuery,
          functions: [
            {
              // Boost newer items
              gauss: {
                created_at: {
                  origin: "now",
                  scale: "30d",
                  decay: 0.5
                }
              },
              weight: 2
            },
            {
              // Boost items with higher ratings
              field_value_factor: {
                field: "rating",
                factor: 1.2,
                modifier: "sqrt",
                missing: 1
              }
            },
            {
              // Boost promoted items
              filter: { term: { promoted: true } },
              weight: 3
            }
          ],
          score_mode: "sum",
          boost_mode: "multiply"
        }
      };
    }
  });

  console.log("Query with function score:", JSON.stringify(queryWithBoosting.query, null, 2));
  return queryWithBoosting;
}

// ========================================
// Example 4: Manual Query Modification
// ========================================

function example4_ManualModification() {
  console.log("\nExample 4: Manual Query Modification");

  const builder = new QueryBuilder(
    {
      searchTerm: "laptop",
      current: 1,
      resultsPerPage: 20
    },
    {
      search_fields: { title: { weight: 3 } },
      result_fields: { title: { raw: {} } },
      facets: {
        category: { type: "value", size: 10 }
      }
    }
  );

  // Build base query
  const query = builder.build();

  // Manually modify the query
  if (query.query?.bool) {
    // Add must_not clause
    query.query.bool.must_not = [
      { term: { archived: true } },
      { term: { deleted: true } }
    ];

    // Add minimum_should_match at bool level
    query.query.bool.minimum_should_match = 1;
  }

  // Modify aggregations
  if (query.aggs?.facet_bucket_all) {
    // Add cardinality aggregation
    query.aggs.facet_bucket_all.aggs = {
      ...query.aggs.facet_bucket_all.aggs,
      unique_brands: {
        cardinality: {
          field: "brand.keyword"
        }
      }
    };
  }

  // Add custom field to _source
  if (query._source && typeof query._source === "object" && "includes" in query._source) {
    query._source.includes?.push("thumbnail_url");
  }

  console.log("Manually modified query:", JSON.stringify(query, null, 2));
  return query;
}

// ========================================
// Example 5: Combining Multiple Extensions
// ========================================

function example5_CombineExtensions() {
  console.log("\nExample 5: Combining Multiple Extensions");

  const builder = new QueryBuilder(
    {
      searchTerm: "laptop",
      current: 1,
      resultsPerPage: 20
    },
    {
      search_fields: { title: { weight: 3 } },
      result_fields: { title: { raw: {} }, description: { snippet: {} } },
      facets: {
        category: { type: "value", size: 10 }
      }
    }
  );

  const fullyCustomizedQuery = builder.buildWithExtensions({
    // Add filters
    query: (q) => ({
      ...q,
      bool: {
        ...q?.bool,
        filter: [
          ...(q?.bool?.filter || []),
          { term: { status: "published" } }
        ],
        must_not: [
          { term: { archived: true } }
        ]
      }
    }),

    // Add custom aggregations
    aggs: (aggs) => ({
      ...aggs,
      price_ranges: {
        range: {
          field: "price",
          ranges: [
            { to: 500 },
            { from: 500, to: 1000 },
            { from: 1000 }
          ]
        }
      }
    }),

    // Modify highlight
    highlight: (h) => ({
      ...h,
      pre_tags: ["<em>"],
      post_tags: ["</em>"],
      number_of_fragments: 3
    }),

    // Add more source fields
    source: (s) => {
      if (s && typeof s === "object" && "includes" in s) {
        return {
          ...s,
          includes: [...(s.includes || []), "image_url", "created_at"]
        };
      }
      return s;
    }
  });

  console.log("Fully customized query:", JSON.stringify(fullyCustomizedQuery, null, 2));
  return fullyCustomizedQuery;
}

// ========================================
// Example 6: Extending Multi-Result Queries
// ========================================

function example6_ExtendMultiResultQueries() {
  console.log("\nExample 6: Extending Multi-Result Queries");

  const builder = new MultiResultQueryBuilder(
    {
      searchTerm: "webinar"
    },
    {
      resultSets: {
        past: {
          baseFilter: {
            field: "date",
            type: "all",
            values: [{ to: "now", name: "past" }]
          },
          resultsPerPage: 10,
          current: 1
        },
        upcoming: {
          baseFilter: {
            field: "date",
            type: "all",
            values: [{ from: "now", name: "upcoming" }]
          },
          resultsPerPage: 5,
          current: 1
        }
      },
      search_fields: { title: { weight: 3 } },
      result_fields: { title: { raw: {} }, date: { raw: {} } }
    }
  );

  const extendedMultiQuery = builder.buildWithExtensions({
    // Add global filters
    query: (q) => ({
      ...q,
      bool: {
        ...q?.bool,
        filter: [
          ...(q?.bool?.filter || []),
          { term: { language: "en" } }
        ]
      }
    }),

    // Add custom aggregation alongside result sets
    aggs: (aggs) => ({
      ...aggs,
      total_registrations: {
        sum: {
          field: "registration_count"
        }
      }
    })
  });

  console.log("Extended multi-result query:", JSON.stringify(extendedMultiQuery, null, 2));
  return extendedMultiQuery;
}

// ========================================
// Example 7: Real-World Use Case - E-commerce
// ========================================

function example7_RealWorldEcommerce() {
  console.log("\nExample 7: Real-World E-commerce Query");

  const builder = new QueryBuilder(
    {
      searchTerm: "running shoes",
      current: 1,
      resultsPerPage: 24,
      filters: [
        { field: "brand", values: ["Nike", "Adidas"], type: "any" }
      ],
      sort: [{ field: "popularity", direction: "desc" }]
    },
    {
      search_fields: {
        name: { weight: 3 },
        description: { weight: 1 },
        brand: { weight: 2 }
      },
      result_fields: {
        name: { raw: {} },
        description: { snippet: { size: 150 } },
        price: { raw: {} },
        brand: { raw: {} },
        image_url: { raw: {} }
      },
      facets: {
        brand: { type: "value", size: 20 },
        size: { type: "value", size: 15 },
        color: { type: "value", size: 20 },
        price: {
          type: "range",
          ranges: [
            { to: 50, name: "Under $50" },
            { from: 50, to: 100, name: "$50 - $100" },
            { from: 100, to: 200, name: "$100 - $200" },
            { from: 200, name: "Over $200" }
          ]
        }
      },
      disjunctiveFacets: ["brand", "color"]
    }
  );

  const ecommerceQuery = builder.buildWithExtensions({
    // Add business rules
    query: (q) => {
      return {
        function_score: {
          query: {
            ...q,
            bool: {
              ...q?.bool,
              filter: [
                ...(q?.bool?.filter || []),
                { term: { in_stock: true } },
                { term: { status: "active" } }
              ]
            }
          },
          functions: [
            // Boost items on sale
            { filter: { term: { on_sale: true } }, weight: 1.5 },
            // Boost items with high ratings
            { field_value_factor: { field: "avg_rating", factor: 1.2, missing: 3 } },
            // Boost items with recent sales
            { gauss: { last_sold_at: { origin: "now", scale: "7d", decay: 0.5 } } }
          ],
          score_mode: "sum",
          boost_mode: "multiply"
        }
      };
    },

    // Add analytics aggregations
    aggs: (aggs) => ({
      ...aggs,
      avg_price: { avg: { field: "price" } },
      min_price: { min: { field: "price" } },
      max_price: { max: { field: "price" } },
      avg_rating: { avg: { field: "avg_rating" } },
      total_in_stock: { sum: { field: "stock_count" } }
    })
  });

  console.log("E-commerce query:", JSON.stringify(ecommerceQuery, null, 2));
  return ecommerceQuery;
}

// Run examples
if (require.main === module) {
  example1_AddCustomFilters();
  example2_ModifyAggregations();
  example3_FunctionScoreBoosting();
  example4_ManualModification();
  example5_CombineExtensions();
  example6_ExtendMultiResultQueries();
  example7_RealWorldEcommerce();
}

export {
  example1_AddCustomFilters,
  example2_ModifyAggregations,
  example3_FunctionScoreBoosting,
  example4_ManualModification,
  example5_CombineExtensions,
  example6_ExtendMultiResultQueries,
  example7_RealWorldEcommerce
};
