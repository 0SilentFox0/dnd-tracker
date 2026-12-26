import { statSync } from 'node:fs';
import path from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { CampaignCover } from '@/components/campaigns/CampaignCover';

describe('CampaignCover', () => {
    it('the default decoration is a small picture: local files are not resized', () => {
        const html = renderToStaticMarkup(
            <CampaignCover width={1800} height={620} />
        );

        const src = /src="([^"]+)"/.exec(html)?.[1] ?? '';

        const bytes = statSync(path.join(process.cwd(), 'public', src)).size;

        expect(bytes / 1024).toBeLessThan(250);
    });
});
