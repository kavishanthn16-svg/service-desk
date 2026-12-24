export function parseDurationMs(value: string) {
  const match = value.trim().match(/^(\d+)\s*(ms|s|m|h|d)?$/i);
  if (!match) throw new Error('JWT_EXPIRES_IN must be a duration such as 8h');
  const amount = Number(match[1]);
  const multiplier = { ms: 1, s: 1000, m: 60_000, h: 3_600_000, d: 86_400_000 }[
    (match[2] ?? 'ms').toLowerCase() as 'ms' | 's' | 'm' | 'h' | 'd'
  ];
  return amount * multiplier;
}
