export interface TableSchema {
  name: string;
  description: string;
  columns: { name: string; type: string; note?: string }[];
}

/** The fictional "Bazaar" retail database every SQL challenge runs against. */
export const SQL_SCHEMA: TableSchema[] = [
  {
    name: "customers",
    description: "People who have shopped with Bazaar",
    columns: [
      { name: "customer_id", type: "INT", note: "PK" },
      { name: "name", type: "TEXT" },
      { name: "city", type: "TEXT" },
      { name: "signup_date", type: "DATE" },
    ],
  },
  {
    name: "orders",
    description: "One row per checkout",
    columns: [
      { name: "order_id", type: "INT", note: "PK" },
      { name: "customer_id", type: "INT", note: "FK → customers" },
      { name: "order_date", type: "DATE" },
      { name: "status", type: "TEXT" },
      { name: "total_amount", type: "DECIMAL" },
    ],
  },
  {
    name: "order_items",
    description: "Products inside each order",
    columns: [
      { name: "order_id", type: "INT", note: "FK → orders" },
      { name: "product_id", type: "INT", note: "FK → products" },
      { name: "quantity", type: "INT" },
      { name: "unit_price", type: "DECIMAL" },
    ],
  },
  {
    name: "products",
    description: "Everything Bazaar sells",
    columns: [
      { name: "product_id", type: "INT", note: "PK" },
      { name: "name", type: "TEXT" },
      { name: "category", type: "TEXT" },
      { name: "price", type: "DECIMAL" },
    ],
  },
];
