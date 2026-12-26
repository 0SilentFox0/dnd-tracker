import type { AttackModSource } from './types';

import { mountedMods } from '@/systems/wfrp/rules/combat/movement/mounted';

export const talentMods: AttackModSource = (c) => mountedMods(c);
