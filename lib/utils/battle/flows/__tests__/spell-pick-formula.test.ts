import { describe, expect, it } from 'vitest';

import { ParticipantSide } from '@/lib/constants/battle';
import { placed } from '@/lib/utils/battle/__tests__/fixtures/placed';
import { buildSpellPick } from '@/lib/utils/battle/flows/spell/flow';
import { resolveSpellTargets } from '@/lib/utils/battle/spell/spell-targeting';
import { resolveTargeting } from '@/lib/utils/battle/spell/targeting/values';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { SpellTargeting } from '@/lib/utils/spells/model/schema';
import type { BookSpell } from '@/types/content/spells';

const targeting: SpellTargeting = {
    kind: 'area',
    side: 'enemy',
    maxTargets: { formula: '1d4' },
    range: { formula: '20 + 10' },
};

const spell = {
    id: 's1',
    name: 'Formula area',
    level: 1,
    cost: 'action',
    dice: 1,
    targeting,
    resolution: { kind: 'auto' },
    spellEffects: [],
} as unknown as BookSpell;

const caster = placed('c', { side: ParticipantSide.ALLY });

describe('formula targeting: client and server agree', () => {
    it('the pick and the server resolver read the same numbers', () => {
        const pick = buildSpellPick([caster], caster, spell, DEFAULT_RULES);

        const resolved = resolveTargeting(targeting, caster);

        expect(resolved).toMatchObject({ maxTargets: 2, range: 30 });
        expect(pick.maxTargets).toBe(2);
        expect(pick.range).toBe(30);
    });

    it('the server rejects more targets than the formula average allows', () => {
        const ps = [caster, placed('e1'), placed('e2'), placed('e3')];

        const res = resolveSpellTargets(
            ps,
            caster,
            { id: 's1', groupId: null, level: 1 },
            resolveTargeting(
                { kind: 'area', side: 'enemy', maxTargets: { formula: '1' } },
                caster
            ),
            ['e1', 'e2'], { map: null, rules: DEFAULT_RULES }
        );

        expect(res.ok).toBe(false);
    });
});
