// Which database to use. A database connected in Vercel with the prefix "SG"
// (the Singapore one) wins over the plain DATABASE_URL variables.
const env = (name: string) => process.env[`SG_${name}`] ?? process.env[`SG${name}`];

/** For the running app: the pooled URL suits serverless functions best. */
export function runtimeDatabaseUrl() {
  return env("DATABASE_URL_POOLED") ?? env("DATABASE_URL") ?? process.env.DATABASE_URL_POOLED ?? process.env.DATABASE_URL;
}

/** For migrations and the seed: a direct connection. */
export function directDatabaseUrl() {
  return env("DATABASE_URL") ?? process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL;
}
