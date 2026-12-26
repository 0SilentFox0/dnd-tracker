import { describe, expect, it } from 'vitest';

import { ParticipantSide } from '@/lib/constants/battle';
import { makeEffect, makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import { EffectSchema } from '@/lib/utils/abilities/schema/effects/effects';
import { creatureTypeOf } from '@/lib/utils/battle/participant/creature-type';
import { matchesTargetFilter } from '@/lib/utils/battle/spell/target-filter';
import { isRevealed } from '@/lib/utils/battle/vision/sight';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { BattleParticipant } from '@/types/battle';

const withEffect = (p: BattleParticipant, e: ReturnType<typeof makeEffect>) => ({
    ...p,
    battleData: { ...p.battleData, activeEffects: [e] },
});

describe('flag schemas', () => {
    it('accept the new flags and condition fields', () => {
        for (const e of [
            { kind: 'flag', flag: 'revealed', to: 'grantSource' },
            { kind: 'flag', flag: 'creatureTypeAs', type: 'fey' },
            { kind: 'flag', flag: 'noRestBenefit' },
            {
                kind: 'applyCondition',
                condition: 'frightened',
                duration: { rounds: 10 },
                saveEnds: { ability: 'wisdom', when: 'noSightOfSource', by: 'action' },
                endsOn: ['outOfSight'],
                endsMinFeet: 60,
            },
        ])
            expect(EffectSchema.safeParse(e).success, JSON.stringify(e)).toBe(true);

        expect(
            EffectSchema.safeParse({ kind: 'flag', flag: 'revealed', to: 'anyone' }).success
        ).toBe(false);
    });
});

describe('revealed to the grant source (mind spike)', () => {
    const bound = makeEffect('spike', {
        source: { participantId: 'caster', name: 'c' },
        abilityEffects: [{ kind: 'flag', flag: 'revealed', to: 'grantSource' }],
    });

    const target = withEffect(makeParticipant({ id: 't', side: ParticipantSide.ENEMY }), bound);

    const caster = makeParticipant({ id: 'caster' });

    const other = makeParticipant({ id: 'other' });

    it('only its source sees through', () => {
        const all = [target, caster, other];

        expect(isRevealed(all, target, caster)).toBe(true);
        expect(isRevealed(all, target, other)).toBe(false);
        expect(isRevealed(all, target)).toBe(false);
    });

    it('an unbound reveal works for everyone', () => {
        const lit = withEffect(
            makeParticipant({ id: 't' }),
            makeEffect('lit', { abilityEffects: [{ kind: 'flag', flag: 'revealed' }] })
        );

        expect(isRevealed([lit], lit, other)).toBe(true);
    });
});

describe('creature type mask (arcanist magic aura)', () => {
    const humanoid = makeParticipant({ id: 'h' });

    humanoid.abilities.creatureType = 'humanoid';

    const masked = withEffect(
        humanoid,
        makeEffect('mask', { abilityEffects: [{ kind: 'flag', flag: 'creatureTypeAs', type: 'fey' }] })
    );

    it('spells see the masked type', () => {
        expect(creatureTypeOf(masked)).toBe('fey');
        expect(creatureTypeOf(humanoid)).toBe('humanoid');

        const lvl = { spellLevel: 2 };

        expect(matchesTargetFilter(masked, { creatureTypes: ['humanoid'] }, lvl, DEFAULT_RULES)).toBe(false);
        expect(matchesTargetFilter(masked, { creatureTypes: ['fey'] }, lvl, DEFAULT_RULES)).toBe(true);
        expect(matchesTargetFilter(humanoid, { creatureTypes: ['humanoid'] }, lvl, DEFAULT_RULES)).toBe(true);
    });
});
