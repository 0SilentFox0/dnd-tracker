import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { HELP_AREAS } from '@/lib/onboarding/types';

describe('help area art', () => {
    it.each(HELP_AREAS)('%s: has its art file', (area) => {
        expect(
            existsSync(join(process.cwd(), `public/help-art/${area}.webp`))
        ).toBe(true);
    });
});
