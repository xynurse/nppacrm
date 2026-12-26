export function encodeToParam(value: unknown): string {
  return encodeURIComponent(JSON.stringify(value));
}
