import { describe, expect, it } from 'vitest';

import { resolveSpellDuration } from '../overrides/durations';
import { SPELL_OVERRIDES } from '../overrides/spells';

import { ParticipantSide } from '@/lib/constants/battle';
import {
    makeEffect,
    makeParticipant,
    seq,
} from '@/lib/utils/abilities/__tests__/fixtures';
import { findFlags } from '@/lib/utils/abilities/engine/core/collect-modifiers';
import { fallDamageNegated } from '@/lib/utils/abilities/engine/effects/fall-damage';
import { castSpell } from '@/lib/utils/battle/spell';
import { inlineSummonRequests } from '@/lib/utils/battle/spell/cast/summon-inline';
import {
    grantMoveBlock,
    spendGrantMove,
} from '@/lib/utils/battle/spell/source/grant-move';
import type { CastableSpell } from '@/lib/utils/battle/types/spell-process';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import {
    type SpellEffect,
    SpellEffectSchema,
} from '@/lib/utils/spells/model/schema';
import type { BattleParticipant, SpellGrant } from '@/types/battle';

const get = (slug: string) =>
    resolveSpellDuration(SPELL_OVERRIDES[`srd-2024_${slug}`], 10);

const effectsOf = (slug: string) =>
    (get(slug)?.spellEffects ?? []) as SpellEffect[];

const caster = (): BattleParticipant => {
    const base = makeParticipant({ id: 'c' });

    return {
        ...base,
        spellcasting: {
            ...base.spellcasting,
            spellSlots: Object.fromEntries(
                [1, 2, 5].map((l) => [l, { max: 1, current: 1 }])
            ),
        },
    };
};

const cast = (
    slug: string,
    level: number,
    option: number,
    target: BattleParticipant
) => {
    const c = caster();

    const spell: CastableSpell = {
        id: `srd-2024_${slug}`,
        name: slug,
        level,
        groupId: null,
        definition: {
            dice: 0,
            cost: 'action',
            targeting: get(slug).targeting ?? { kind: 'enemy' },
            resolution: get(slug).resolution ?? { kind: 'auto' },
            effects: effectsOf(slug),
            raceModifiers: [],
        } as unknown as CastableSpell['definition'],
    };

    const r = castSpell({
        rules: DEFAULT_RULES,
        caster: c,
        spell,
        targetIds: [target.basicInfo.id],
        allParticipants: [c, target],
        currentRound: 1,
        battleId: 'b',
        diceRolls: [],
        saveRolls: [{ participantId: target.basicInfo.id, roll: 1 }],
        rng: seq(0.5),
        castLevel: level,
        slotKey: String(level),
        optionIndex: option,
    } as never);

    return r.allParticipantsUpdated.find(
        (p) => p.basicInfo.id === target.basicInfo.id
    )!;
};

describe('p11d2 calm-emotions', () => {
    it('rows satisfy the schema', () => {
        for (const slug of [
            'calm-emotions',
            'feather-fall',
            'tree-stride',
            'animate-objects',
            'reverse-gravity',
        ])
            for (const e of effectsOf(slug))
                expect(SpellEffectSchema.safeParse(e).success, slug).toBe(true);
    });

    it('option 1 suppresses charmed/frightened and grants immunity', () => {
        const charmed = withCharm(
            makeParticipant({ id: 't', side: ParticipantSide.ENEMY })
        );

        const out = cast('calm-emotions', 2, 0, charmed);

        const suppressed = out.battleData.activeEffects.find((e) =>
            e.effects.some((m) => m.type === 'charmed')
        );

        expect(suppressed?.suppressedUntil).toBeDefined();
        expect(
            findFlags([out], 't', 'conditionImmunity').some((f) =>
                (f.conditions as string[]).includes('charmed')
            )
        ).toBe(true);
    });

    it('option 2 makes the target indifferent, ends on damage, and does not suppress', () => {
        const charmed = withCharm(
            makeParticipant({ id: 't', side: ParticipantSide.ENEMY })
        );

        const out = cast('calm-emotions', 2, 1, charmed);

        const calm = out.battleData.activeEffects.find((e) =>
            e.effects.some((m) => m.type === 'indifferent')
        );

        expect(calm?.breakOnDamage).toBe(true);
        expect(calm?.source?.participantId).toBe('c');
        expect(
            out.battleData.activeEffects.find((e) =>
                e.effects.some((m) => m.type === 'charmed')
            )?.suppressedUntil
        ).toBeUndefined();
    });
});

function withCharm(p: BattleParticipant): BattleParticipant {
    return {
        ...p,
        battleData: {
            ...p.battleData,
            activeEffects: [
                makeEffect('charm', {
                    type: 'condition',
                    effects: [{ type: 'charmed', value: 1 }],
                }),
            ],
        },
    };
}

describe('p11d2 feather-fall and fall damage', () => {
    it('feather-fall grants noFallDamage for 10 rounds to up to five allies', () => {
        const out = cast('feather-fall', 1, 0, makeParticipant({ id: 'a' }));

        expect(findFlags([out], 'a', 'noFallDamage')).toHaveLength(1);
    });

    it('only fall-tagged damage is negated', () => {
        const warded = cast('feather-fall', 1, 0, makeParticipant({ id: 'a' }));

        expect(fallDamageNegated([warded], 'a', { fall: true })).toBe(true);
        expect(fallDamageNegated([warded], 'a', {})).toBe(false);
        expect(
            fallDamageNegated([makeParticipant({ id: 'b' })], 'b', {
                fall: true,
            })
        ).toBe(false);
    });

    it('reverse-gravity tags both the ceiling hit and the return fall', () => {
        const json = JSON.stringify(effectsOf('reverse-gravity'));

        expect(json.match(/"fall":true/g)).toHaveLength(2);
    });
});

describe('p11d2 tree-stride (movement-cost grant)', () => {
    const grant: SpellGrant = {
        spellId: 's',
        key: 'cast:x:0',
        inline: undefined,
        noAction: true,
        moveFeet: 10,
    };

    it('is a movement grant with a teleporting subcast', () => {
        const g = effectsOf('tree-stride')[0] as Extract<
            SpellEffect,
            { kind: 'grantCast' }
        >;

        expect(g).toMatchObject({
            kind: 'grantCast',
            cost: 'movement',
            moveFeet: 10,
        });
        expect(g.cast.teleportSelf).toBe(true);
    });

    it('spends movement, once per round, and refuses without it', () => {
        const p = makeParticipant({ id: 'p' });

        expect(grantMoveBlock(p, grant, 1, DEFAULT_RULES)).toBeNull();

        const after = spendGrantMove(p, grant, 1, DEFAULT_RULES);

        expect(after.battleData.movementUsed).toBe(2);
        expect(grantMoveBlock(after, grant, 1, DEFAULT_RULES)).toBe(
            'errors.grantMoveSpent'
        );
        expect(grantMoveBlock(after, grant, 2, DEFAULT_RULES)).toBeNull();

        const tired = {
            ...p,
            battleData: { ...p.battleData, movementUsed: 99 },
        };

        expect(grantMoveBlock(tired, grant, 1, DEFAULT_RULES)).toBe(
            'errors.grantMoveShort'
        );
    });

    it('a grant without moveFeet is never blocked', () => {
        expect(
            grantMoveBlock(
                makeParticipant({ id: 'p' }),
                { spellId: 's' },
                1,
                DEFAULT_RULES
            )
        ).toBeNull();
    });
});

describe('p11d2 animate-objects (ability-based count)', () => {
    const summon = (mod: number, form = 0) => {
        const c = caster();

        c.abilities.modifiers.intelligence = mod;
        c.spellcasting.spellcastingAbility = 'intelligence';

        const options = (
            effectsOf('animate-objects')[0] as { options: SpellEffect[] }
        ).options;

        return inlineSummonRequests({
            effects: [options[form]],
            caster: c,
            rules: DEFAULT_RULES,
            spell: { id: 'a', name: 'a', level: 5 },
            castLevel: 5,
            saveDc: 14,
            round: 1,
            castId: 'x',
        } as never)[0].count;
    };

    it('uses the spellcasting modifier clamped to 1..10, divided by the size weight (minimum one)', () => {
        expect(summon(4)).toBe(4);
        expect(summon(0)).toBe(1);
        expect(summon(12)).toBe(10);
        expect(summon(5, 1)).toBe(2);
        expect(summon(1, 2)).toBe(1);
        expect(summon(7, 2)).toBe(2);
    });
});
