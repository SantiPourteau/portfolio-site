// What the style selector says for each style id. The ids and their order come from the
// manifest; these labels say what the published student really draws, which is not always what
// the style was meant to be. A style without a label shows its id.
const LABELS = {
  pencil_sketch: 'Pencil sketch',
  anime: 'Soft paint (anime attempt, did not reach the style)',
  pixel_art: 'Pixel blocks',
  comic: 'Ink outlines (comic)',
  // Styles of v2. models/v2 has a trained model of six of them; the other ids belong to other
  // recipes of v2. These names say what each style is meant to be, and the model falls short of
  // some (DEC-078 in DECISIONS.md).
  oil_painting: 'Oil painting',
  watercolor: 'Watercolour and ink',
  woodblock: 'Woodblock print',
  clay: 'Clay figure',
  neon: 'Neon light',
  flat_cartoon: 'Flat cartoon',
  pencil_drawing: 'Pencil drawing',
  marble_statue: 'Marble statue',
  charcoal_sketch: 'Charcoal sketch',
  ink_watercolor: 'Ink and watercolour',
  oil_dabs: 'Oil painting',
  marble_bust: 'Marble statue',
  cel_cartoon: 'Cartoon',
  pop_art: 'Pop art',
  blueprint: 'Blueprint',
};

export const styleLabel = (id) => (Object.hasOwn(LABELS, id) ? LABELS[id] : id);
