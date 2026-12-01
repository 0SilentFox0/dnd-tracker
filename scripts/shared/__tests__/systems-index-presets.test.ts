import path from 'node:path';
import { describe, expect, it } from 'vitest';

import { d20PresetsIn, systemIdsIn } from '../systems-index';

const ROOT = path.resolve(__dirname, '../../..');

describe('d20PresetsIn', () => {
    it('lists d20 and every preset composed on it', async () => {
        expect(await d20PresetsIn(ROOT, systemIdsIn(ROOT))).toEqual([
            'd20',
            'dnd5e',
            'homm',
        ]);
    });
});
