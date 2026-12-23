import * as fs from 'fs';
import * as path from 'path';
import { describe, expect, it } from 'vitest';

import { HEROES } from '@/lib/utils/templates/__tests__/fixtures/heroes-pack';

describe('unit icons', () => {
    it('every unit has assets/unit-icons/<slug>.webp', () => {
        const missing = HEROES.rows('units').map((u) => u.slug).filter(
            (slug) =>
                !fs.existsSync(
                    path.join(
                        process.cwd(),
                        'assets',
                        'unit-icons',
                        `${slug}.webp`
                    )
                )
        );

        expect(missing).toEqual([]);
    });
});
