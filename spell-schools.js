// @ts-check
// 24x24 sigils of the eight schools of magic, shared by spell cards and the school filter.

/** @type {Readonly<Record<string, string>>} */
export const SPELL_SCHOOL_SIGILS = {
  abjuration: '<path d="M12 3l8 3.5v5.5c0 4.8-3.4 8.2-8 10-4.6-1.8-8-5.2-8-10V6.5z"/><circle cx="12" cy="12" r="3"/>',
  conjuration: '<polygon points="12,2 15,9 22,12 15,15 12,22 9,15 2,12 9,9"/><circle cx="12" cy="12" r="2"/>',
  divination: '<path d="M2 12s4-6 10-6 10 6 10 6-4 6-10 6-10-6-10-6z"/><circle cx="12" cy="12" r="3"/>',
  enchantment: '<path d="M12 21s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 5.5-7 10-7 10z"/>',
  evocation: '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
  illusion: '<circle cx="10" cy="12" r="6"/><circle cx="14" cy="12" r="6"/>',
  necromancy: '<circle cx="12" cy="10" r="6"/><path d="M9 15v5h6v-5M10 10h.01M14 10h.01"/>',
  transmutation: '<polygon points="12,3 21,19 3,19"/><circle cx="12" cy="14" r="3"/>',
};
