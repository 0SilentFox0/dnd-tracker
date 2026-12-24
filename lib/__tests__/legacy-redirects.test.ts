import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

import nextConfig from '@/next.config';
import { ROOT } from '@/scripts/shared/system-ratchet';

const DM_PAGES = path.join(ROOT, 'app/(app)/campaigns/[id]/dm');

describe('old addresses of the module pages', () => {
    it.each(['skills', 'main-skills', 'artifact-sets'])(
        '/dm/%s and everything below it moved to /dm/system for good',
        async (section) => {
            const redirects = await nextConfig.redirects?.();

            expect(redirects).toContainEqual({
                source: `/campaigns/:id/dm/${section}/:rest*`,
                destination: `/campaigns/:id/dm/system/${section}/:rest*`,
                permanent: true,
            });
            expect(fs.existsSync(path.join(DM_PAGES, section))).toBe(false);
        }
    );
});
