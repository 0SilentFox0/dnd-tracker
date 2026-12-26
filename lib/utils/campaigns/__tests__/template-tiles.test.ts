import { describe, expect, it } from 'vitest';

import { buildOfficialTiles } from '@/lib/utils/campaigns/template-tiles';
import type { TemplateCard } from '@/types/campaign/campaigns';

const card = (id: string, templateKey: string): TemplateCard => ({
    id,
    name: id,
    description: null,
    visibility: 'official',
    counts: {},
    locale: 'en',
    templateKey,
    kind: 'template',
});

describe('buildOfficialTiles order', () => {
    it('puts each empty template right after its full one', () => {
        const tiles = buildOfficialTiles(
            [
                card('srd0', 'srd-5.2-empty'),
                card('srd', 'srd-5.2'),
                card('grim', 'grim-d100'),
                card('grim0', 'grim-d100-empty'),
                card('hom', 'heroes-homm'),
            ],
            { uiLocale: 'en' }
        );

        expect(tiles.map((t) => t.card.id)).toEqual([
            'srd',
            'srd0',
            'grim',
            'grim0',
            'hom',
        ]);
    });
});
