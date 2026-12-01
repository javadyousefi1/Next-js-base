/** PostgreSQL connection settings, shared by the Nest runtime and the migration CLI. */
export function databaseConfig() {
  return {
    host: process.env.DB_HOST || "localhost",
    port: Number(process.env.DB_PORT || 5432),
    username: process.env.DB_USER || "shop_tools",
    password: process.env.DB_PASS,
    database: process.env.DB_NAME || "online_shop_tools",
  };
}
