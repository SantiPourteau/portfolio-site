// Which model directory the page uses. `?models=` picks it.

// The sets the page offers. The first is the default. Their labels and the note about what limits
// each one are in src/i18n.js (`models` and `modelNotes`), keyed by directory.
export const MODEL_SETS = [
  { dir: 'models/v2' }, // six styles
  { dir: 'models/h3' }, // four styles, the small model
];

export const DEFAULT_MODELS = MODEL_SETS[0].dir;

/** The directory that a query string asks for, without a trailing slash. */
export const modelsDir = (search) => (new URLSearchParams(search).get('models') ?? DEFAULT_MODELS).replace(/\/+$/, '');

/** The offered directory that a query string asks for, or null if it names another one. */
export function offeredModels(search) {
  const dir = modelsDir(search);
  return MODEL_SETS.some((set) => set.dir === dir) ? dir : null;
}

/** The query string that opens `dir`, keeping the other parameters of `search` (`lang` among them). */
export function queryFor(search, dir) {
  const params = new URLSearchParams(search);
  if (dir === DEFAULT_MODELS) params.delete('models');
  else params.set('models', dir);
  const query = params.toString().replaceAll('%2F', '/'); // a query may hold slashes as they are
  return query && `?${query}`;
}

/** The licence notice of a model directory. */
export const noticeUrl = (dir) => `${dir.replace(/\/+$/, '')}/NOTICE.txt`;
