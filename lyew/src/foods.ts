import list from './foods.json';
import type { Food } from './types';
export const FOODS = list as unknown as Food[];
