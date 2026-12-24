import { expect, it } from 'vitest';

import { FLOOR_FS } from '../animated-floor-shader';

import { LABEL_FS } from '@/lib/utils/canvas/terrain/world/labels';

it('counts time and pixels in 32 bits: 16-bit mediump of a phone makes water jerk after some minutes', () => {
    for (const source of [FLOOR_FS, LABEL_FS]) expect(source).toContain('precision highp float;');
});
