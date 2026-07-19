type CreatureLookupLogger = Pick<Console, "error" | "warn">;

export function logCreatureLookupFailure(
  status: number,
  creatureName: string,
  logger: CreatureLookupLogger = console,
): void {
  const message = `TibiaWiki API Error: ${status} for ${creatureName}`;
  if (status === 404) {
    logger.warn(message);
    return;
  }

  logger.error(message);
}
