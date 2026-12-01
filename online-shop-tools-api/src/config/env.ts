/** Reads a whole-number environment variable, failing at startup when it is out of range. */
export function wholeNumber(name: string, fallback: number, min: number, max?: number): number {
  const value = Number(process.env[name] || fallback);
  if (!Number.isInteger(value) || value < min || (max !== undefined && value > max)) {
    const range = max === undefined ? `at least ${min}` : `from ${min} to ${max}`;
    throw new Error(`${name} must be a whole number ${range}`);
  }
  return value;
}
