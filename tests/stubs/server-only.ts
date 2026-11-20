/**
 * Stand-in for the `server-only` package under Vitest.
 *
 * The real module throws unless it is loaded by the React Server Components
 * build, which is the point of it — but it means a plain Node test cannot
 * import anything that guards itself with it. Tests run server-side code by
 * definition, so the guard has nothing to protect here.
 */
export {};
