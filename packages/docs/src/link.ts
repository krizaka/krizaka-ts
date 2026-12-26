/**
 * Where the help entry of a screen leads. The only entry a browser file imports: it holds no page and no label, and imports nothing.
 */

/** What `helpRoutes` gives: the page of each screen, `null` when several pages name it. */
export type HelpRoutes = Readonly<Record<string, string | null>>;

/** How precisely a segment of a screen names a segment of the address; the most precise screen wins. */
const LITERAL = 2;
const DYNAMIC = 1;
const REST = 0;

const segmentsOf = (address: string) => address.split("/").filter((segment) => segment !== "");
const isRest = (segment: string) => segment.startsWith("[...");
const isDynamic = (segment: string) => segment.startsWith("[");

function precisionOf(segment: string): number {
  if (isRest(segment)) return REST;
  return isDynamic(segment) ? DYNAMIC : LITERAL;
}

/** How precisely each segment of `screen` names the address, or null when it is another screen. */
function precision(screen: string, address: readonly string[]): number[] | null {
  const segments = segmentsOf(screen);
  const rest = segments.findIndex(isRest);
  if (rest < 0 ? segments.length !== address.length : address.length <= rest) return null;
  const named = segments.every((segment, i) => isDynamic(segment) || segment === address[i]);
  return named ? segments.map(precisionOf) : null;
}

/** Compares two precisions from their first segment on. */
function morePrecise(a: readonly number[], b: readonly number[]): number {
  const at = a.findIndex((value, i) => value !== b[i]);
  return at < 0 ? 0 : (a[at] ?? 0) - (b[at] ?? 0);
}

/**
 * The address of the help page of the screen at `address` (the path as the browser shows it), or of the contents when no page, or
 * several, name that screen. What follows `?` or `#` does not count. The language at the front of the address, `/fr` or `/en`, is kept at the front of the link.
 */
export function helpHref(base: string, routes: HelpRoutes, address: string): string {
  const [screenAddress = ""] = address.split(/[?#]/);
  const segments = segmentsOf(screenAddress);
  const isLocalised = segments[0] === "fr" || segments[0] === "en";
  const language = isLocalised ? `/${segments.shift()}` : "";
  let best: { precision: number[]; page: string | null } | undefined;
  for (const [screen, page] of Object.entries(routes)) {
    const found = precision(screen, segments);
    if (found && (!best || morePrecise(found, best.precision) > 0)) best = { precision: found, page };
  }
  return best?.page ? `${language}${base}/${best.page}` : `${language}${base}`;
}
