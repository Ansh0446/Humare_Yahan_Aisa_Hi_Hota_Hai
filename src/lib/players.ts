/** Collapse spaces so "Rahul  K" and "Rahul K" are the same name. */
export const cleanName = (s: string) => s.trim().replace(/\s+/g, ' ');

export const isNameTaken = (name: string, players: readonly string[]) => {
  const n = cleanName(name).toLowerCase();
  return !!n && players.some((p) => p.toLowerCase() === n);
};

/** null = fine (or empty). Otherwise the red message to show. */
export function playerNameError(name: string, players: readonly string[]): string | null {
  const n = cleanName(name);
  if (!n) return null;
  if (isNameTaken(n, players)) return `"${n}" is not available. You can enter the full name or something like ${n.split(' ')[0]}_123.`;
  return null;
}

export const searchPlayers = (players: readonly string[], q: string) => {
  const s = q.trim().toLowerCase();
  return players.filter((p) => !s || p.toLowerCase().includes(s)).sort((a, b) => a.localeCompare(b));
};
