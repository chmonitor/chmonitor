/**
 * The absolute right-hand corner of a nav row is one stack of slots, ordered
 * from the edge inward:
 *
 *   chevron / "…"   collapsible trigger on a group row, or the below-lg touch menu
 *   pin             hover-revealed on the rail
 *   hide            hover-revealed on the rail
 *   customize       the group "+" button
 *   add             hover-revealed on the rail
 *   badge           isNew / count (innermost by default)
 *
 * A slot steps left of every slot occupied closer to the edge. The badge is
 * the innermost slot on a leaf row, but a group row's chevron owns that
 * corner, so there the badge steps left of it (`badgeBesideChevron`).
 *
 * Keep every `right-*` offset in this file: the chevron-on-badge collision
 * happened because the group row's badge and chevron each picked `right-1`
 * independently.
 */
export const rightEdge = {
  /** Collapsible chevron trigger (w-6) on a group row. */
  chevron: 'right-1',
  /** Below-lg "…" touch menu (size-9) on a leaf row. */
  rowActions: 'right-1',
  rowActionsBesideBadge: 'right-8',
  /** Hover pin (w-5). */
  pin: 'right-2',
  pinBesideBadge: 'right-7',
  /** Hover hide (w-5). */
  hide: 'right-7',
  hideBesideBadge: 'right-12',
  /** Group "+" customize (w-5), always left of the chevron. */
  customize: 'right-8',
  /** Hover add (w-5). */
  add: 'right-12',
  addBesideBadge: 'right-16',
  /** isNew / count badge (min-w-5). */
  badge: 'right-1',
  /** Badge on a row whose innermost slot is a chevron. */
  badgeBesideChevron: 'right-8',
} as const
