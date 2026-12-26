import { describe, expect, it } from 'vitest';

import { ParticipantSide } from '@/lib/constants/battle';
import { placed } from '@/lib/utils/battle/__tests__/fixtures/placed';
import { assertAttackAllowed } from '@/lib/utils/battle/attack/assert-allowed';
import { resolveSpellTargets } from '@/lib/utils/battle/spell/spell-targeting';
import { BattleRuleError } from '@/lib/utils/battle/store/errors';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { applyCondition5e } from '@/systems/d20/rules/conditions/apply';

const SPELL = { id: 'sp', groupId: 'chaos', level: 1 };

const scene = () =>
    applyCondition5e(
        [
            placed('c', { side: ParticipantSide.ALLY }),
            placed('mage'),
            placed('e2'),
        ],
        'c',
        {
            key: 'charmed',
            rounds: 5,
            source: { participantId: 'mage', name: 'mage' },
            sourceName: 'mage',
            timedKey: 'charmed',
            round: 1,
            rules: DEFAULT_RULES,
        }
    ).participants;

describe('charmed caster', () => {
    it('single hostile target that is the charmer is rejected', () => {
        const ps = scene();

        const res = resolveSpellTargets(ps, ps[0], SPELL, { kind: 'enemy' }, [
            'mage',
        ], { map: null, rules: DEFAULT_RULES });

        expect(res.ok).toBe(false);
    });

    it('area spell drops the charmer from the targets', () => {
        const ps = scene();

        const res = resolveSpellTargets(
            ps,
            ps[0],
            SPELL,
            { kind: 'area', side: 'enemy', maxTargets: 2 },
            ['mage', 'e2'], { map: null, rules: DEFAULT_RULES }
        );

        expect(res).toEqual({ ok: true, targetIds: ['e2'] });
    });

    it('attacking the charmer throws', () => {
        const ps = scene();

        expect(() =>
            assertAttackAllowed(ps[0], ps[0].battleData.attacks[0], [ps[1]])
        ).toThrow(BattleRuleError);
        expect(() =>
            assertAttackAllowed(ps[0], ps[0].battleData.attacks[0], [ps[2]])
        ).not.toThrow();
    });
});
