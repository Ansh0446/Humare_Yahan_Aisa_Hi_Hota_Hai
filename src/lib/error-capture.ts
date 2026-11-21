let lastCapturedError: { error: unknown; at: number } | undefined;
const originalConsoleError = console.error.bind(console);
console.error = (...args: unknown[]) => {
  for (const a of args) if (a instanceof Error) lastCapturedError = { error: a, at: Date.now() };
  originalConsoleError(...args);
};
export function consumeLastCapturedError(): unknown {
  if (!lastCapturedError || Date.now() - lastCapturedError.at > 5000) return undefined;
  const { error } = lastCapturedError;
  lastCapturedError = undefined;
  return error;
}
