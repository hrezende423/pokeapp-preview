/**
 * Destinations that exist as nav entries but have no feature behind them yet.
 *
 * Kept in its own module, importing nothing, so both the nav config and the
 * placeholder component can read it without a cycle between them.
 *
 * Removing an entry here is how a stub graduates: point the nav config at the
 * real component instead and delete the line.
 */
/* Every stub has graduated; the list stays so a new placeholder is one line.
   Training and Optimization graduated as the Training tool (W4-1, 2026-12-19),
   keeping its id so the dropdown line stays where it was (../tools/pages.ts). */
export const STUB_PAGES: readonly { readonly id: never; readonly label: string }[] = []

export type StubPageId = (typeof STUB_PAGES)[number]['id']

export function findStub(id: string): { id: StubPageId; label: string } | undefined {
  return STUB_PAGES.find((p) => p.id === id)
}
