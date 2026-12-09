import { describe, expect, it } from 'vitest';

import { classifyRow } from '../classify';
import { rowFromRaw } from '../load';

const grant = (extra: Record<string, unknown>) =>
    rowFromRaw(
        {
            slug: 'slow-like',
            name: 'Slow-like',
            spellEffects: [
                {
                    kind: 'grantAbility',
                    ability: { effects: [{ kind: 'note', text: 'n' }] },
                    ...extra,
                },
            ],
        },
        'spells'
    );

describe('grantAbility wrapper', () => {
    it('stays note-only without modifiers or markers', () => {
        expect(classifyRow(grant({}), new Set())).toBe('noteOnly');
        expect(classifyRow(grant({ markers: [] }), new Set())).toBe('noteOnly');
    });

    it('counts modifiers as effects', () => {
        const row = grant({
            modifiers: [{ kind: 'modifyStat', stat: 'speed' }],
        });

        expect(row.effects.map((e) => e.kind)).toContain('modifyStat');
        expect(classifyRow(row, new Set())).toBe('structured');
    });

    it('counts non-empty markers as a marker effect', () => {
        const row = grant({ markers: ['no_reaction'] });

        expect(row.effects.map((e) => e.kind)).toContain('marker');
        expect(classifyRow(row, new Set())).toBe('structured');
    });
});
