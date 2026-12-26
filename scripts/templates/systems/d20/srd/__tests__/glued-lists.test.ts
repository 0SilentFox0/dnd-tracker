import { describe, expect, it } from 'vitest';

import { splitGluedList } from '../lib/text';

import artifacts from '@/data/templates/srd-5.2/artifacts.json';
import uk from '@/data/templates/srd-5.2/i18n/uk.json';
import spells from '@/data/templates/srd-5.2/spells.json';
import units from '@/data/templates/srd-5.2/units.json';

describe('splitGluedList', () => {
    it('a list inside a paragraph gets a line per bullet, the text after it its own paragraph', () => {
        expect(
            splitGluedList(
                "Choose three facts: - Locations of settlements - One creature (GM's choice) - Bodies of water For example, you could find a town."
            )
        ).toBe(
            "Choose three facts:\n\n- Locations of settlements\n- One creature (GM's choice)\n- Bodies of water\n\nFor example, you could find a town."
        );
    });

    it('two bullets on one line of a list are parted', () => {
        expect(
            splitGluedList(
                '- *Web* in one room (it stays) - Gust of Wind\n- *Fog*'
            )
        ).toBe('- *Web* in one room (it stays)\n- Gust of Wind\n- *Fog*');
    });

    it('a dash inside a sentence stays', () => {
        const text =
            'The wall is 10 feet high - Medium creatures fit.\n- One - two';

        expect(splitGluedList(text)).toBe(text);
    });
});

describe('texts of the SRD pack', () => {
    const texts = [
        ...[...spells, ...artifacts].map((r) => [r.slug, r.description]),
        ...units.flatMap((u) =>
            u.abilities.map((a) => [u.slug, a.description ?? ''])
        ),
        ...Object.entries(uk).flatMap(([key, { text, en }]) => [
            [key, text],
            [`${key} (en)`, en],
        ]),
    ];

    it('no list is glued into one line, in either language', () => {
        expect(
            texts
                .filter(([, text]) => splitGluedList(text) !== text)
                .map(([key]) => key)
        ).toEqual([]);
    });

    it('the translated lists have as many bullets as the English ones', () => {
        const bullets = (text: string) => text.match(/^- /gm)?.length ?? 0;

        expect(
            Object.entries(uk)
                .filter(([, { text, en }]) => bullets(text) !== bullets(en))
                .map(([key]) => key)
        ).toEqual([]);
    });
});
