/**
 * Folds text for search. Must stay identical to public.jeera_normalize() in
 * supabase/migrations/0001_init.sql, or the app and the database will disagree.
 */
export const normalize = (s: string) =>
  s
    .toLowerCase()
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .trim();

// Letters people type for the same sound; names are stored with the plain Arabic one.
const LOOSE: Record<string, string> = { ڤ: 'ف', پ: 'ب', چ: 'ج', گ: 'ج' };
// Words that say what kind of thing it is, not which one.
const FILLER = new Set(['كمبوند', 'كومباوند', 'كمباوند', 'كومبوند', 'compound', 'مشروع', 'شارع']);

export const searchWords = (query: string) => {
  const words = normalize(query.replace(/[ڤپچگ]/g, (c) => LOOSE[c]).replace(/[\u064B-\u0652،,]/g, ' '))
    .split(/\s+/)
    .filter(Boolean);
  const useful = words.filter((w) => !FILLER.has(w));
  return useful.length ? useful : words;
};

const STRUCTURE_WORDS: Record<string, 'عمارة' | 'فيلا' | 'برج'> = {
  عماره: 'عمارة', مبني: 'عمارة', building: 'عمارة', فيلا: 'فيلا', فيله: 'فيلا', villa: 'فيلا', برج: 'برج', tower: 'برج',
};

/** "عمارة ١٢ ميفيدا" -> place words ["ميفيدا"], number "12", structure "عمارة". */
export const splitBuildingQuery = (query: string) => {
  const words = searchWords(query).filter((w) => w !== 'رقم');
  const structureWord = words.find((w) => w in STRUCTURE_WORDS);
  const rest = words.filter((w) => w !== structureWord);
  const number = [...rest].reverse().find((w) => /^\d+[a-zء-ي]?$/.test(w));
  return {
    /** Everything but the structure word: a project can have a number in its own name. */
    words: rest,
    withoutNumber: rest.filter((w) => w !== number),
    number,
    structure: structureWord ? STRUCTURE_WORDS[structureWord] : undefined,
  };
};

/** Projects whose own name has every word come before those found by area or developer. */
export const rankProjects = <P extends { name: string; nameAr: string }>(projects: P[], words: string[]): P[] => {
  const score = (p: P) => {
    const names = normalize(`${p.name} ${p.nameAr} ${p.name.replace(/ /g, '')} ${p.nameAr.replace(/ /g, '')}`);
    return words.length > 0 && words.every((w) => names.includes(w)) ? 0 : 1;
  };
  return [...projects].sort((a, b) => score(a) - score(b) || a.nameAr.localeCompare(b.nameAr, 'ar'));
};

/**
 * What makes two building labels the same building: "عمارة J 195", "عمارة j-195" and
 * "عمارة J١٩٥". Must stay identical to public.jeera_building_key() in
 * supabase/migrations/0020_same_building.sql.
 */
export const buildingKey = (label: string) => normalize(label).replace(/[\s-]+/g, '');

/** "126C" and "C126" are usually one plot written two ways: worth asking, not worth assuming. */
export const looseNumber = (number: string) => {
  const key = buildingKey(number);
  const m = /^(\d+)([a-zء-ي])$/.exec(key);
  return m ? `${m[2]}${m[1]}` : key;
};
