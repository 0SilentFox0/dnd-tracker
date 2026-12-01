import { describe, expect, it } from 'vitest';

import { ParticipantSide } from '@/lib/constants/battle';
import { textOf } from '@/lib/i18n/test/text';
import {
    makeEffect,
    makeParticipant,
    resolved,
    seq,
} from '@/lib/utils/abilities/__tests__/fixtures';
import { applyEffect } from '@/lib/utils/abilities/registry/effects';
import type { Effect } from '@/lib/utils/abilities/schema';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { beginConcentration } from '@/systems/d20/rules/concentration/sustain';
import type { BattleParticipant } from '@/types/battle';

const held = (): BattleParticipant[] => {
    const caster = makeParticipant({ id: 'c', side: ParticipantSide.ENEMY });

    const victim = makeParticipant({ id: 'v' });

    const begun = beginConcentration(
        [caster, victim],
        'c',
        'c:sp@1#0',
        'Hold',
        3
    ).participants;

    return begun.map((p) =>
        p.basicInfo.id === 'v'
            ? {
                  ...p,
                  battleData: {
                      ...p.battleData,
                      activeEffects: [
                          makeEffect('held', {
                              concentrationOf: {
                                  casterId: 'c',
                                  castId: 'c:sp@1#0',
                              },
                          }),
                      ],
                  },
              }
            : p
    );
};

function breakIt(
    ps: BattleParticipant[],
    targetId: string,
    effect: Effect,
    rng = 0.5
) {
    const ability = resolved({
        trigger: { event: 'turnStart' },
        effects: [effect],
        ...(effect.kind === 'breakConcentration' && effect.save
            ? { save: { ability: effect.save.ability, dc: 12 } }
            : {}),
    });

    return applyEffect({
        participants: ps,
        ability,
        effectIndex: 0,
        ownerId: 'o',
        effect,
        targetIds: [targetId],
        event: { type: 'turnStart', actorId: 'o' },
        ctx: { round: 1, rng: seq(rng), rules: DEFAULT_RULES },
    });
}

const effectsOf = (ps: BattleParticipant[], id: string) =>
    ps.find((p) => p.basicInfo.id === id)?.battleData.activeEffects ?? [];

describe('breakConcentration', () => {
    const plain: Effect = { kind: 'breakConcentration' };

    it('without a save drops the hold and everything bound to it', () => {
        const r = breakIt(held(), 'c', plain);

        expect(effectsOf(r.participants, 'c')).toHaveLength(0);
        expect(effectsOf(r.participants, 'v')).toHaveLength(0);
        expect(r.messages.map((m) => textOf(m)).join(' ')).toContain('Hold');
    });

    it('is a no-op on a target that holds nothing', () => {
        const r = breakIt(held(), 'v', plain);

        expect(effectsOf(r.participants, 'v')).toHaveLength(1);
        expect(r.messages).toHaveLength(0);
    });

    it('a successful save keeps the hold', () => {
        const r = breakIt(
            held(),
            'c',
            { kind: 'breakConcentration', save: { ability: 'constitution' } },
            0.99
        );

        expect(effectsOf(r.participants, 'v')).toHaveLength(1);
    });

    it('a failed save loses the hold', () => {
        const r = breakIt(
            held(),
            'c',
            { kind: 'breakConcentration', save: { ability: 'constitution' } },
            0
        );

        expect(effectsOf(r.participants, 'v')).toHaveLength(0);
    });
});
