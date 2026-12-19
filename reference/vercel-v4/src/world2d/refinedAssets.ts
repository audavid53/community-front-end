// Versioned art overrides. Original assets remain available for comparison/rollback.
export function characterAsset(base: string): string {
  return base === 'amara' ? 'amara-v2' : base;
}

const refinedProps = new Set([
  'f_desk-0-1-1-1--0',
  'f_chairDesk-2-1-1-1--0',
  'f_pottedPlant-0-1-1-1--0',
  'f_loungeSofa-0-1-1-1--0',
]);

export function mapSpriteAsset(file: string): string {
  const key = file.replace(/^sprites\//, '').replace(/\.webp$/, '');
  return '/assets/generated/maps/' + (refinedProps.has(key) ? `sprites/refined-v2/${key}.webp` : file);
}
