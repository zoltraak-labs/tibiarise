type Environment = Record<string, string | undefined>;

export type RuntimePoolConfig = {
  max: number;
  connectionTimeoutMillis: number;
  idleTimeoutMillis: number;
};

const defaults: RuntimePoolConfig = {
  max: 5,
  connectionTimeoutMillis: 10_000,
  idleTimeoutMillis: 30_000,
};

function boundedInteger(
  value: string | undefined,
  fallback: number,
  maximum: number,
): number {
  if (!value || !/^[1-9]\d*$/.test(value)) return fallback;

  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed <= maximum ? parsed : fallback;
}

export function getPoolOptions(
  environment: Environment = process.env,
): RuntimePoolConfig & { connectionString: string | undefined } {
  return {
    connectionString: environment.DATABASE_URL,
    ...getPoolConfig(environment),
  };
}

export function getPoolConfig(
  environment: Environment = process.env,
): RuntimePoolConfig {
  return {
    max: boundedInteger(environment.DATABASE_POOL_MAX, defaults.max, 50),
    connectionTimeoutMillis: boundedInteger(
      environment.DATABASE_POOL_CONNECTION_TIMEOUT_MS,
      defaults.connectionTimeoutMillis,
      300_000,
    ),
    idleTimeoutMillis: boundedInteger(
      environment.DATABASE_POOL_IDLE_TIMEOUT_MS,
      defaults.idleTimeoutMillis,
      300_000,
    ),
  };
}
