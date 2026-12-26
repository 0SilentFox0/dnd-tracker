import { describe, expect, it } from 'vitest';

import { SPELL_FLAG_ROWS } from '@/lib/utils/abilities/registry/effects/flags/rows-spell';
import { EffectSchema } from '@/lib/utils/abilities/schema/effects/effects';

const flag = (extra: Record<string, unknown>) =>
    EffectSchema.safeParse({
        kind: 'flag',
        flag: 'spellFailure',
        percent: 25,
        ...extra,
    });

describe('spellFailure flag', () => {
    it('rejects somaticOnly together with verbalOnly', () => {
        expect(flag({ somaticOnly: true, verbalOnly: true }).success).toBe(
            false
        );
        expect(flag({ somaticOnly: true }).success).toBe(true);
        expect(flag({ verbalOnly: true }).success).toBe(true);
        expect(flag({}).success).toBe(true);
    });

    it('defaults to a plain 25% failure and hides the opposite toggle', () => {
        const row = SPELL_FLAG_ROWS.spellFailure;

        expect(row.defaults).toEqual({ percent: 25 });

        const visible = (name: string, v: Record<string, unknown>) =>
            row.fields.find((f) => f.name === name)?.visibleWhen?.(v) ?? true;

        expect(visible('verbalOnly', { somaticOnly: true })).toBe(false);
        expect(visible('somaticOnly', { verbalOnly: true })).toBe(false);
        expect(visible('somaticOnly', {})).toBe(true);
    });
});
