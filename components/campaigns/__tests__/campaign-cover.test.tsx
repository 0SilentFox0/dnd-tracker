import { renderToStaticMarkup } from 'react-dom/server';
import { statSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

import { CampaignCover } from '@/components/campaigns/CampaignCover';

describe('CampaignCover', () => {
    it('the file behind the default decoration is small', () => {
        const html = renderToStaticMarkup(
            <CampaignCover width={1800} height={620} />
        );

        const src = /src="([^"]+)"/.exec(html)?.[1] ?? '';

        const file = new URLSearchParams(src.split('?')[1]).get('url') ?? src;

        const bytes = statSync(path.join(process.cwd(), 'public', file)).size;

        expect(bytes / 1024).toBeLessThan(250);
    });
});
