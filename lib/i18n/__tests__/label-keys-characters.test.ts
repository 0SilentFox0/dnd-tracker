import { describe } from 'vitest';

import { expectLabelKeys } from '../test/label-keys';

import { HERO_KINDS } from '@/lib/constants/characters/hero-kinds';

describe('characters label registries have translations', () => {
    expectLabelKeys(
        'characters',
        'archetypes',
        [...HERO_KINDS, 'universal'].map((k) => `${k}.name`)
    );
});
