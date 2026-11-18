/** Tiny class-name joiner, so no utility dependency lands in the bundle. */
export function cx(
  ...parts: Array<string | false | null | undefined>
): string {
  return parts.filter(Boolean).join(" ");
}
