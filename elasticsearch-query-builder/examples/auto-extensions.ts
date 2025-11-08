/**
 * Examples showing automatic query extensions passed to constructor
 */

import { QueryBuilder, MultiResultQueryBuilder } from "../src";
import type { RequestState, QueryConfig, QueryExtensions } from "../src";

// ========================================
// Example 1: Simple - Add Custom Filters
// ========================================

console.log("=== Example 1: Add Custom Filters Automatically ===\n");

const extensions1: QueryExtensions = {
  query: (q) => {
    if (!q?.bool) return q;
    return {
      ...q,
      bool: {
        ...q.bool,
        filter: [
          ...(q.bool.filter || []),
          { term: { status: "active" } },
          { term: { visibility: "public" } }
        ]
      }
    };
  }
};

const builder1 = new QueryBuilder(
  {
    searchTerm: "laptop",
    current: 1,
    resultsPerPage: 20
  },
  {
    search_fields: { title: { weight: 3 } },
    result_fields: { title: { raw: {} } }
  },
  extensions1 // Extensions automatically applied on build()
);

const query1 = builder1.build();
console.log("Query with auto-applied filters:");
console.log(JSON.stringify(query1.query, null, 2));
console.log("\n");

// ========================================
// Example 2: Add Custom Aggregations
// ========================================

console.log("=== Example 2: Add Custom Aggregations ===\n");

const extensions2: QueryExtensions = {
  aggs: (aggs) => ({
    ...aggs,
    price_stats: {
      stats: { field: "price" }
    },
    avg_rating: {
      avg: { field: "rating" }
    }
  })
};

const builder2 = new QueryBuilder(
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
  },
  extensions2
);

const query2 = builder2.build();
console.log("Aggregations with custom stats:");
console.log(JSON.stringify(query2.aggs, null, 2));
console.log("\n");

// ========================================
// Example 3: Function Score Boosting
// ========================================

console.log("=== Example 3: Function Score Boosting ===\n");

const extensions3: QueryExtensions = {
  query: (q) => ({
    function_score: {
      query: q,
      functions: [
        {
          filter: { term: { promoted: true } },
          weight: 3
        },
        {
          field_value_factor: {
            field: "popularity",
            factor: 1.2,
            modifier: "sqrt",
            missing: 1
          }
        }
      ],
      score_mode: "sum",
      boost_mode: "multiply"
    }
  })
};

const builder3 = new QueryBuilder(
  {
    searchTerm: "laptop",
    current: 1,
    resultsPerPage: 20
  },
  {
    search_fields: { title: { weight: 3 } },
    result_fields: { title: { raw: {} } }
  },
  extensions3
);

const query3 = builder3.build();
console.log("Query with function score:");
console.log(JSON.stringify(query3.query, null, 2));
console.log("\n");

// ========================================
// Example 4: Multiple Extensions Combined
// ========================================

console.log("=== Example 4: Multiple Extensions Combined ===\n");

const multiExtensions: QueryExtensions = {
  // Add filters
  query: (q) => {
    if (!q?.bool) return q;
    return {
      ...q,
      bool: {
        ...q.bool,
        filter: [
          ...(q.bool.filter || []),
          { term: { status: "published" } }
        ],
        must_not: [
          { term: { archived: true } }
        ]
      }
    };
  },

  // Add custom aggregations
  aggs: (aggs) => ({
    ...aggs,
    price_ranges: {
      range: {
        field: "price",
        ranges: [
          { to: 500, key: "budget" },
          { from: 500, to: 1000, key: "mid" },
          { from: 1000, key: "premium" }
        ]
      }
    }
  }),

  // Modify entire request (most powerful)
  request: (req) => ({
    ...req,
    track_total_hits: true,
    min_score: 0.5
  })
};

const builder4 = new QueryBuilder(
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
  },
  multiExtensions
);

const query4 = builder4.build();
console.log("Fully customized query:");
console.log(JSON.stringify(query4, null, 2));
console.log("\n");

// ========================================
// Example 5: Multi-Result with Extensions
// ========================================

console.log("=== Example 5: Multi-Result with Extensions ===\n");

const multiResultExtensions: QueryExtensions = {
  query: (q) => {
    if (!q?.bool) return q;
    return {
      ...q,
      bool: {
        ...q.bool,
        filter: [
          ...(q.bool.filter || []),
          { term: { language: "en" } }
        ]
      }
    };
  },

  aggs: (aggs) => ({
    ...aggs,
    total_webinars: {
      value_count: { field: "_id" }
    }
  })
};

const builder5 = new MultiResultQueryBuilder(
  { searchTerm: "elasticsearch" },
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
  },
  multiResultExtensions
);

const query5 = builder5.build();
console.log("Multi-result query with extensions:");
console.log(JSON.stringify(query5, null, 2));
console.log("\n");

// ========================================
// Example 6: Real-World Use Case
// ========================================

console.log("=== Example 6: Real-World E-commerce with Auto Extensions ===\n");

// Define reusable extensions
const ecommerceExtensions: QueryExtensions = {
  // Business rules: only show in-stock, active items
  query: (q) => {
    if (!q?.bool) return q;
    return {
      function_score: {
        query: {
          ...q,
          bool: {
            ...q.bool,
            filter: [
              ...(q.bool.filter || []),
              { term: { in_stock: true } },
              { term: { status: "active" } }
            ]
          }
        },
        functions: [
          // Boost items on sale
          { filter: { term: { on_sale: true } }, weight: 1.5 },
          // Boost high-rated items
          { field_value_factor: { field: "avg_rating", factor: 1.2, missing: 3 } }
        ],
        score_mode: "sum",
        boost_mode: "multiply"
      }
    };
  },

  // Add analytics aggregations
  aggs: (aggs) => ({
    ...aggs,
    price_stats: { stats: { field: "price" } },
    avg_rating: { avg: { field: "avg_rating" } }
  })
};

const ecommerceBuilder = new QueryBuilder(
  {
    searchTerm: "running shoes",
    current: 1,
    resultsPerPage: 24,
    filters: [
      { field: "brand", values: ["Nike", "Adidas"], type: "any" }
    ]
  },
  {
    search_fields: {
      name: { weight: 3 },
      description: { weight: 1 }
    },
    result_fields: {
      name: { raw: {} },
      price: { raw: {} },
      image_url: { raw: {} }
    },
    facets: {
      brand: { type: "value", size: 20 },
      size: { type: "value", size: 15 }
    }
  },
  ecommerceExtensions // Automatically applied
);

const ecommerceQuery = ecommerceBuilder.build();
console.log("E-commerce query with business rules:");
console.log(JSON.stringify(ecommerceQuery, null, 2));
