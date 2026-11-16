/**
 * Field Sketch character specs. One rig (FieldOfficerRig + geometry), many
 * characters: a spec sets the skeleton proportions, uniform cut, headwear,
 * face construction and palette. New characters are data, not copied code.
 *
 * Coordinates: origin between the feet, y up is negative (same as all rigs).
 */
import type { EyeStyle } from '../concepts/kit';

export interface FieldSketchSpec {
  id: string;
  /** Skeleton */
  hip: { x: number; y: number };
  neck: { x: number; y: number };
  shoulderX: number;
  shoulderY: number;
  chestPivotY: number;
  upperArm: number;
  foreArm: number;
  /** Face centre above the neck pivot. */
  faceOffset: number;
  /** Legs: hip joint x, top of the visible trouser, boot/gaiter style. */
  legX: number;
  legTopY: number;
  legWidth: number;
  legStyle: 'boots' | 'puttees';
  /** Coat cut (body-local points; mirrored left/right). */
  coat: {
    topX: number;
    topY: number;
    shoulderEdgeX: number;
    shoulderEdgeY: number;
    waistX: number;
    waistY: number;
    beltTop: number;
    beltBottom: number;
    hemX: number;
    hemY: number;
    collarTop: number;
    collarHalf: number;
    buttons: { x: number; ys: number[] };
    pockets: boolean;
    strap: 'sam' | 'satchel';
    shoulderBoards: 'brass' | 'cloth';
  };
  headwear: 'peaked' | 'sidecap';
  /** Head shape scale (x, y) applied to the base egg; features follow. */
  head: { sx: number; sy: number };
  face: {
    eye: Omit<EyeStyle, 'white' | 'skin' | 'ink'>;
    browPath: string;
    browY: number;
    browTravel: number;
    nose: 'hook' | 'button';
    mustache: boolean;
    mouthWidth: number;
    mouthY: number;
    ears: { x: number; rx: number; ry: number; y: number };
    hair: 'greyTemples' | 'darkFringe';
  };
  handR: number;
  colors: {
    ink: string;
    coat: string;
    coatShade: string;
    trousers: string;
    boots: string;
    gaiter: string;
    skin: string;
    skinShade: string;
    glove: string;
    gloveCrease: string;
    hair: string;
    brow: string;
    brass: string;
    facing: string;
    white: string;
    dark: string;
    cap: string;
    capBand: string;
    strap: string;
  };
}

/** The General ("The Colonel") — numbers are the original Field Sketch values. */
export const GENERAL_SPEC: FieldSketchSpec = {
  id: 'general',
  hip: { x: 0, y: -300 },
  neck: { x: 0, y: -532 },
  shoulderX: 60,
  shoulderY: -512,
  chestPivotY: -430,
  upperArm: 118,
  foreArm: 104,
  faceOffset: -70,
  legX: 24,
  legTopY: -220,
  legWidth: 38,
  legStyle: 'boots',
  coat: {
    topX: 56,
    topY: -530,
    shoulderEdgeX: 76,
    shoulderEdgeY: -494,
    waistX: 81,
    waistY: -330,
    beltTop: -344,
    beltBottom: -329,
    hemX: 92,
    hemY: -172,
    collarTop: -548,
    collarHalf: 22,
    buttons: { x: -8, ys: [-496, -462, -428, -394] },
    pockets: false,
    strap: 'sam',
    shoulderBoards: 'brass',
  },
  headwear: 'peaked',
  head: { sx: 1, sy: 1 },
  face: {
    eye: { cx: 21, cy: -6, rx: 10.5, ry: 8, pupil: 4.2, look: { x: 5, y: 3.2 }, wideGain: 0.45, lineW: 2.6, outline: false },
    browPath: 'M -15 3 Q -12 -4 0 -4.5 Q 11 -4.5 15 -1 Q 11 2 0 2.5 Q -9 3 -14 7 Z',
    browY: -20,
    browTravel: 0.8,
    nose: 'hook',
    mustache: true,
    mouthWidth: 24,
    mouthY: 40,
    ears: { x: 51, rx: 7, ry: 12, y: 2 },
    hair: 'greyTemples',
  },
  handR: 15,
  colors: {
    ink: '#2B2622',
    coat: '#4A5868',
    coatShade: '#3C4856',
    trousers: '#3E3B38',
    boots: '#26211E',
    gaiter: '#26211E',
    skin: '#E6BE98',
    skinShade: '#D3A57F',
    glove: '#7A5C44',
    gloveCrease: '#4E3A2B',
    hair: '#A7A29A',
    brow: '#3E3832',
    brass: '#B8954A',
    facing: '#8E3B2E',
    white: '#F6F2EA',
    dark: '#4A231D',
    cap: '#4A5868',
    capBand: '#8E3B2E',
    strap: '#3A2E25',
  },
};

/**
 * The Messenger — a young, lanky dispatch rider. Distinct by construction,
 * not by recolour: narrow shoulders, long neck and legs, short belted tunic
 * with breast pockets and a satchel strap, puttees, tilted side cap, no
 * mustache, button nose, bigger ears, thin arched brows, larger eyes.
 */
export const MESSENGER_SPEC: FieldSketchSpec = {
  id: 'messenger',
  hip: { x: 0, y: -330 },
  neck: { x: 0, y: -556 },
  shoulderX: 48,
  shoulderY: -532,
  chestPivotY: -452,
  upperArm: 112,
  foreArm: 100,
  faceOffset: -72,
  legX: 20,
  legTopY: -300,
  legWidth: 30,
  legStyle: 'puttees',
  coat: {
    topX: 42,
    topY: -552,
    shoulderEdgeX: 58,
    shoulderEdgeY: -518,
    waistX: 60,
    waistY: -368,
    beltTop: -382,
    beltBottom: -369,
    hemX: 68,
    hemY: -286,
    collarTop: -566,
    collarHalf: 16,
    buttons: { x: 0, ys: [-530, -500, -470, -440, -410] },
    pockets: true,
    strap: 'satchel',
    shoulderBoards: 'cloth',
  },
  headwear: 'sidecap',
  head: { sx: 0.86, sy: 1.02 },
  face: {
    eye: { cx: 19, cy: -4, rx: 11.5, ry: 9.5, pupil: 3.8, look: { x: 5.5, y: 3.6 }, wideGain: 0.55, lineW: 2.4, outline: false },
    browPath: 'M -13 1 Q -6 -6 4 -5.5 Q 11 -5 14 -1 Q 10 -2 3 -2.5 Q -5 -2.5 -12 3 Z',
    browY: -24,
    browTravel: 0.9,
    nose: 'button',
    mustache: false,
    mouthWidth: 20,
    mouthY: 36,
    ears: { x: 45, rx: 9, ry: 15, y: 4 },
    hair: 'darkFringe',
  },
  handR: 14,
  colors: {
    ink: '#2B2622',
    coat: '#6E7F93',
    coatShade: '#5D6D80',
    trousers: '#47443F',
    boots: '#2A231F',
    gaiter: '#9A8E6E',
    skin: '#EBC6A2',
    skinShade: '#D8AB86',
    glove: '#EBC6A2',
    gloveCrease: '#B98B69',
    hair: '#4A3426',
    brow: '#4A3426',
    brass: '#B8954A',
    facing: '#B8954A',
    white: '#F7F3EB',
    dark: '#4A231D',
    cap: '#5D6D80',
    capBand: '#8E3B2E',
    strap: '#6B4A30',
  },
};
