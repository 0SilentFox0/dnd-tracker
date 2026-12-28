import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { HELP_AREA_LOOK } from '@/lib/constants/platform/help-areas';
import { HELP_AREAS } from '@/lib/onboarding/types';

describe('HELP_AREA_LOOK', () => {
    it.each(HELP_AREAS)('%s: the art flag matches the file', (area) => {
        expect(HELP_AREA_LOOK[area].art).toBe(
            existsSync(join(process.cwd(), `public/help-art/${area}.webp`))
        );
    });
});
