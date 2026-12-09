// Which modelers go where on the home page. No page code in here, so `npm test` can run it.
//
// In modelers.json a modeler can have:
//   "status": "hidden"   not public yet: only the owner sees its card (marked "Hidden")
//   "popular": 1         a place in the "Most popular" row (1 = first)
//   "new": true          a place in the "Just added" row

export const isHidden = (m) => m.status === 'hidden';
const canSee = (m, me) => !isHidden(m) || Boolean(me && me.owner);

/** Public modelers ranked by "popular". */
export function popularList(modelers) {
  return modelers.filter((m) => !isHidden(m) && Number(m.popular) > 0).sort((a, b) => a.popular - b.popular);
}

/** Public modelers marked new. */
export const newList = (modelers) => modelers.filter((m) => !isHidden(m) && m.new);

/**
 * The card groups, one per category in the order the categories first appear.
 * The owner gets one more group at the end with the hidden modelers.
 */
export function groupList(modelers, me) {
  const live = modelers.filter((m) => !isHidden(m));
  const groups = [...new Set(live.map((m) => m.category))].map((title) => ({ title, hidden: false, items: live.filter((m) => m.category === title) }));
  const hidden = modelers.filter((m) => isHidden(m) && canSee(m, me));
  if (hidden.length) groups.push({ title: 'Not public yet (only you can see these)', hidden: true, items: hidden });
  return groups;
}

/** How many modelers a plan opens (hidden ones are not counted). */
export function countForLevel(modelers, levelOf, level) {
  return modelers.filter((m) => !isHidden(m) && levelOf(m.tier) <= level).length;
}
