import { publicAsset } from '../platform/publicAsset';

export type PresidentId = 'trump' | 'biden' | 'obama' | 'bush';

export type PresidentHairStyle = PresidentId;

export interface PresidentConfig {
  id: PresidentId;
  name: string;
  shortName: string;
  ordinal: string;
  years: string;
  portraitFile: string;
  skin: string;
  suit: string;
  shirt: string;
  tie: string;
  hair: string;
  hairStyle: PresidentHairStyle;
  /** Three.js UV crop (origin bottom-left) so the rooftop disc shows the face, not the full bust. */
  faceRepeat: [number, number];
  faceOffset: [number, number];
}

export const PRESIDENT_LIST: PresidentConfig[] = [
  {
    id: 'trump',
    name: 'Donald Trump',
    shortName: 'Trump',
    ordinal: '47th President',
    years: '2025–present',
    portraitFile: 'presidents/trump.jpg',
    skin: '#f3d0b0',
    suit: '#1e3a5f',
    shirt: '#f8fafc',
    tie: '#b91c1c',
    hair: '#e6c37a',
    hairStyle: 'trump',
    faceRepeat: [0.62, 0.58],
    faceOffset: [0.19, 0.36],
  },
  {
    id: 'biden',
    name: 'Joe Biden',
    shortName: 'Biden',
    ordinal: '46th President',
    years: '2021–2025',
    portraitFile: 'presidents/biden.jpg',
    skin: '#efd3b8',
    suit: '#1e293b',
    shirt: '#f8fafc',
    tie: '#1d4ed8',
    hair: '#e7e5e4',
    hairStyle: 'biden',
    faceRepeat: [0.52, 0.46],
    faceOffset: [0.24, 0.48],
  },
  {
    id: 'obama',
    name: 'Barack Obama',
    shortName: 'Obama',
    ordinal: '44th President',
    years: '2009–2017',
    portraitFile: 'presidents/obama.jpg',
    skin: '#9c6234',
    suit: '#1e293b',
    shirt: '#f8fafc',
    tie: '#dc2626',
    hair: '#1c1917',
    hairStyle: 'obama',
    faceRepeat: [0.5, 0.44],
    faceOffset: [0.25, 0.5],
  },
  {
    id: 'bush',
    name: 'George W. Bush',
    shortName: 'Bush',
    ordinal: '43rd President',
    years: '2001–2009',
    portraitFile: 'presidents/bush.jpg',
    skin: '#e2b896',
    suit: '#1f2937',
    shirt: '#f8fafc',
    tie: '#1e3a8a',
    hair: '#a8a29e',
    hairStyle: 'bush',
    faceRepeat: [0.52, 0.46],
    faceOffset: [0.24, 0.48],
  },
];

export const PRESIDENT_MAP: Record<PresidentId, PresidentConfig> = {
  trump: PRESIDENT_LIST[0],
  biden: PRESIDENT_LIST[1],
  obama: PRESIDENT_LIST[2],
  bush: PRESIDENT_LIST[3],
};

export const DEFAULT_PRESIDENT_ID: PresidentId = 'trump';

export function isPresidentId(value: string | null | undefined): value is PresidentId {
  return value === 'trump' || value === 'biden' || value === 'obama' || value === 'bush';
}

export function presidentPortraitUrl(id: PresidentId): string {
  return publicAsset(PRESIDENT_MAP[id].portraitFile);
}
