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

export const searchWords = (query: string) => normalize(query).split(/\s+/).filter(Boolean);
