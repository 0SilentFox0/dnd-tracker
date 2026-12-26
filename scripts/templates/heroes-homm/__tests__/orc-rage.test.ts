import { describe, expect, it } from 'vitest';

import { ParticipantSide } from '@/lib/constants/battle';
import {
    makeParticipant,
    resolved,
} from '@/lib/utils/abilities/__tests__/fixtures';
import { collectModifiers } from '@/lib/utils/abilities/engine/core/collect-modifiers';
import { runAbilities } from '@/lib/utils/abilities/engine/core/run/run-abilities';
import { countMarks } from '@/lib/utils/abilities/engine/effects/marks';
import { AbilitySchema } from '@/lib/utils/abilities/schema';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { packAbilities } from '@/lib/utils/templates/__tests__/fixtures/heroes-pack';
import type { AbilityEvent } from '@/types/abilities';

const EXPERT = 'racial-orcs-expert';

const ULTIMATE = 'racial-orcs-ultimate';

const hero = (skills: string[]) =>
    makeParticipant({
        id: 'hero',
        abilities: skills.flatMap((skill) =>
            packAbilities('skills', skill).map((a) =>
                resolved(a, { id: skill })
            )
        ),
    });

const army = () => [
    makeParticipant({ id: 'grunt' }),
    makeParticipant({ id: 'foe', side: ParticipantSide.ENEMY }),
];

const fire = (
    ps: ReturnType<typeof makeParticipant>[],
    event: AbilityEvent
) =>
    runAbilities(ps, event, {
        rules: DEFAULT_RULES,
        round: 1,
        rng: () => 0,
    }).participants;

const rungs = (ps: ReturnType<typeof makeParticipant>[]) => {
    const h = ps.find((p) => p.basicInfo.id === 'hero');

    return [1, 2, 3].map((n) => countMarks(h, `rage-${n}`, 'hero'));
};

const meleeBonus = (ps: ReturnType<typeof makeParticipant>[]) =>
    collectModifiers(ps, 'grunt', { damage: { kind: 'melee' } }).percent;

const hit: AbilityEvent = {
    type: 'hit',
    actorId: 'hero',
    targetId: 'foe',
    attackKind: 'melee',
    damage: 5,
};

describe('orcs racial skills', () => {
    it('are four schema-valid skills and the race limits casting to its own cantrips', () => {
        expect(
            packAbilities('races', 'orcs').flatMap((a) =>
                a.effects.filter(
                    (e) => e.kind === 'flag' && e.flag === 'noSpellcasting'
                )
            )
        ).toEqual([{ kind: 'flag', flag: 'noSpellcasting', allowOwnUpToLevel: 0 }]);

        for (const level of ['basic', 'advanced', 'expert', 'ultimate'])
            for (const a of packAbilities('skills', `racial-orcs-${level}`))
                expect(AbilitySchema.safeParse(a).success, a.id).toBe(true);
    });

    it('a hit raises Rage one rung at a time and the army bonus follows the rungs', () => {
        let ps = [hero([EXPERT]), ...army()];

        const seen: number[][] = [];

        const bonus: number[] = [];

        for (let i = 0; i < 4; i++) {
            ps = fire(ps, hit);
            seen.push(rungs(ps));
            bonus.push(meleeBonus(ps));
        }

        expect(seen).toEqual([
            [1, 0, 0],
            [1, 1, 0],
            [1, 1, 1],
            [1, 1, 1],
        ]);
        expect(bonus).toEqual([8, 8, 20, 20]);
    });

    it('an army kill also raises Rage', () => {
        const ps = fire([hero([EXPERT]), ...army()], {
            type: 'kill',
            actorId: 'grunt',
            targetId: 'foe',
        });

        expect(rungs(ps)).toEqual([1, 0, 0]);
    });

    it('Absolute Rage starts the battle at Rage II and adds a crit edge at Rage III', () => {
        let ps = fire([hero([EXPERT, ULTIMATE]), ...army()], {
            type: 'battleStart',
        });

        expect(rungs(ps)).toEqual([1, 1, 0]);

        const crit = () =>
            collectModifiers(ps, 'grunt', { stat: 'critThreshold' }).flat;

        expect(crit()).toBe(0);
        ps = fire(ps, hit);
        expect(rungs(ps)).toEqual([1, 1, 1]);
        expect(crit()).toBe(-1);
    });
});
