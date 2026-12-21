export type Action = 'lead' | 'persuade' | 'connect' | 'create' | 'analyse' | 'organise' | 'care' | 'fix';
export type TypeId = 'main' | 'sweet' | 'plug' | 'creative' | 'brain' | 'organized' | 'carer' | 'fixer';
export type Dir = 'down' | 'up' | 'left' | 'right';
export type Fit = 'perfect' | 'good' | 'neutral' | 'stretch';

export interface Look {
  skin: number;      // index into SKIN_TONES
  hair: number;      // index into HAIR_STYLES
  hairColor: number; // index into HAIR_COLORS
  outfit: string;    // outfit id from OUTFITS
  body: 'a' | 'b';   // two neutral silhouettes (a: straight, b: curved)
  sprite?: string;   // an imported character sheet (tools/blockout/import_layers.py) instead of the layered base
}

export interface Profile {
  first: string;
  last: string;
  ageGroup: 'under18' | 'adult' | 'unknown';
  route: string;
  priority: string;
  skills: string[];
  admission: 'under_review' | 'admitted';
  fromOnboarding: boolean;
}

export type PlaceId =
  | 'plaza' | 'university' | 'school' | 'mall' | 'cafe' | 'park' | 'bank' | 'tech';
