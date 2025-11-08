/**
 * Basic usage examples for Elasticsearch Query Builder
 */

import { QueryBuilder, MultiResultQueryBuilder } from "../src";
import type {
  RequestState,
  QueryConfig,
  MultiResultQueryConfig
} from "../src";

// ========================================
// Example 1: Simple Product Search
// ========================================

function example1_SimpleProductSearch() {
  const queryConfig: QueryConfig = {
    search_fields: {
      title: { weight: 3 },
      description: { weight: 1 },
      brand: { weight: 2 }
    },

    result_fields: {
      title: { raw: {} },
      description: { snippet: { size: 150 } },
      price: { raw: {} },
      brand: { raw: {} },
      category: { raw: {} }
    },

    facets: {
      "category.keyword": {
        type: "value",
        size: 20,
        sort: "count"
      },
      "brand.keyword": {
        type: "value",
        size: 15
      },
      price: {
        type: "range",
        ranges: [
          { from: 0, to: 50, name: "Under $50" },
          { from: 50, to: 100, name: "$50 - $100" },
          { from: 100, to: 200, name: "$100 - $200" },
          { from: 200, name: "Over $200" }
        ]
      }
    },

    disjunctiveFacets: ["category.keyword", "brand.keyword"],
    fuzziness: true
  };

  const state: RequestState = {
    searchTerm: "laptop",
    current: 1,
    resultsPerPage: 20,
    filters: [
      {
        field: "category.keyword",
        values: ["Electronics", "Computers"],
        type: "any"
      }
    ],
    sort: [
      { field: "popularity", direction: "desc" }
    ]
  };

  const builder = new QueryBuilder(state, queryConfig);
  const query = builder.build();

  console.log("Product Search Query:", JSON.stringify(query, null, 2));
  return query;
}

// ========================================
// Example 2: Multi-Result Set (Past/Future Events)
// ========================================

function example2_PastFutureWebinars() {
  const config: MultiResultQueryConfig = {
    resultSets: {
      pastWebinars: {
        baseFilter: {
          field: "event_date",
          type: "all",
          values: [{ to: "now", name: "past" }]
        },
        resultsPerPage: 10,
        current: 1
      },
      upcomingWebinars: {
        baseFilter: {
          field: "event_date",
          type: "all",
          values: [{ from: "now", name: "upcoming" }]
        },
        resultsPerPage: 5,
        current: 1
      }
    },

    search_fields: {
      title: { weight: 3 },
      description: { weight: 1 },
      speaker: { weight: 2 }
    },

    result_fields: {
      title: { raw: {} },
      description: { snippet: { size: 200 } },
      event_date: { raw: {} },
      speaker: { raw: {} },
      topic: { raw: {} }
    },

    facets: {
      "topic.keyword": {
        type: "value",
        size: 20,
        sort: "count"
      },
      "speaker.keyword": {
        type: "value",
        size: 10
      }
    },

    disjunctiveFacets: ["topic.keyword"]
  };

  const state: RequestState = {
    searchTerm: "elasticsearch",
    filters: [
      {
        field: "topic.keyword",
        values: ["Search", "Analytics"],
        type: "any"
      }
    ]
  };

  const builder = new MultiResultQueryBuilder(state, config);
  const query = builder.build();

  console.log("Multi-Result Query:", JSON.stringify(query, null, 2));
  return query;
}

// ========================================
// Example 3: Geo-Distance Search
// ========================================

function example3_GeoDistanceSearch() {
  const queryConfig: QueryConfig = {
    search_fields: {
      name: { weight: 3 },
      description: { weight: 1 },
      address: { weight: 2 }
    },

    result_fields: {
      name: { raw: {} },
      description: { snippet: {} },
      address: { raw: {} },
      location: { raw: {} },
      rating: { raw: {} }
    },

    facets: {
      "category.keyword": {
        type: "value",
        size: 10
      },
      location: {
        type: "range",
        center: "37.7749,-122.4194", // San Francisco
        unit: "mi",
        ranges: [
          { from: 0, to: 5, name: "< 5 miles" },
          { from: 5, to: 10, name: "5-10 miles" },
          { from: 10, to: 25, name: "10-25 miles" },
          { from: 25, name: "> 25 miles" }
        ]
      }
    }
  };

  const state: RequestState = {
    searchTerm: "coffee shop",
    current: 1,
    resultsPerPage: 20,
    filters: [
      {
        field: "location",
        values: [{ from: 0, to: 10, name: "< 10 miles" }],
        type: "all"
      }
    ],
    sort: [
      { field: "rating", direction: "desc" }
    ]
  };

  const builder = new QueryBuilder(state, queryConfig);
  const query = builder.build();

  console.log("Geo-Distance Query:", JSON.stringify(query, null, 2));
  return query;
}

// ========================================
// Example 4: Complex Filtering
// ========================================

function example4_ComplexFiltering() {
  const queryConfig: QueryConfig = {
    search_fields: {
      title: { weight: 3 },
      content: { weight: 1 }
    },

    result_fields: {
      title: { raw: {} },
      content: { snippet: { size: 300 } },
      author: { raw: {} },
      published_date: { raw: {} },
      tags: { raw: {} }
    },

    facets: {
      "author.keyword": {
        type: "value",
        size: 20
      },
      "tags.keyword": {
        type: "value",
        size: 30
      },
      published_date: {
        type: "range",
        ranges: [
          { from: "now-7d/d", name: "Last 7 days" },
          { from: "now-30d/d", name: "Last 30 days" },
          { from: "now-1y/d", name: "Last year" }
        ]
      }
    },

    // Base filters (always applied)
    filters: [
      {
        field: "status",
        values: ["published"],
        type: "all"
      }
    ],

    disjunctiveFacets: ["tags.keyword"]
  };

  const state: RequestState = {
    searchTerm: "machine learning",
    current: 1,
    resultsPerPage: 15,
    filters: [
      // Include multiple authors (OR)
      {
        field: "author.keyword",
        values: ["John Doe", "Jane Smith"],
        type: "any"
      },
      // Must have all these tags (AND)
      {
        field: "tags.keyword",
        values: ["AI", "Python"],
        type: "all"
      },
      // Exclude archived (NOT)
      {
        field: "archived",
        values: [true],
        type: "none"
      },
      // Date range
      {
        field: "published_date",
        values: [{ from: "now-30d/d", name: "Last 30 days" }],
        type: "all"
      }
    ],
    sort: [
      { field: "published_date", direction: "desc" },
      { field: "_score", direction: "desc" }
    ]
  };

  const builder = new QueryBuilder(state, queryConfig);
  const query = builder.build();

  console.log("Complex Filtering Query:", JSON.stringify(query, null, 2));
  return query;
}

// ========================================
// Example 5: Using with @elastic/elasticsearch
// ========================================

async function example5_WithElasticsearchClient() {
  // Note: This requires @elastic/elasticsearch to be installed
  // npm install @elastic/elasticsearch

  /*
  import { Client } from "@elastic/elasticsearch";

  const client = new Client({
    node: "http://localhost:9200"
  });

  const queryConfig: QueryConfig = {
    search_fields: {
      title: { weight: 3 },
      description: {}
    },
    result_fields: {
      title: { raw: {} },
      description: { snippet: {} }
    },
    facets: {
      "category.keyword": {
        type: "value",
        size: 10
      }
    }
  };

  const state: RequestState = {
    searchTerm: "elasticsearch",
    current: 1,
    resultsPerPage: 20
  };

  const builder = new QueryBuilder(state, queryConfig);
  const query = builder.build();

  try {
    const response = await client.search({
      index: "my-index",
      body: query
    });

    console.log("Total hits:", response.hits.total);
    console.log("Results:", response.hits.hits);
    console.log("Facets:", response.aggregations);

    // For multi-result queries
    if (response.aggregations?.result_set_pastWebinars) {
      const pastResults = response.aggregations.result_set_pastWebinars.results.hits.hits;
      console.log("Past webinars:", pastResults);
    }
  } catch (error) {
    console.error("Search error:", error);
  }
  */

  console.log("See comments for usage with @elastic/elasticsearch client");
}

// Run examples
if (require.main === module) {
  console.log("\n=== Example 1: Simple Product Search ===");
  example1_SimpleProductSearch();

  console.log("\n=== Example 2: Multi-Result Set (Past/Future Events) ===");
  example2_PastFutureWebinars();

  console.log("\n=== Example 3: Geo-Distance Search ===");
  example3_GeoDistanceSearch();

  console.log("\n=== Example 4: Complex Filtering ===");
  example4_ComplexFiltering();

  console.log("\n=== Example 5: Using with @elastic/elasticsearch ===");
  example5_WithElasticsearchClient();
}

export {
  example1_SimpleProductSearch,
  example2_PastFutureWebinars,
  example3_GeoDistanceSearch,
  example4_ComplexFiltering,
  example5_WithElasticsearchClient
};
