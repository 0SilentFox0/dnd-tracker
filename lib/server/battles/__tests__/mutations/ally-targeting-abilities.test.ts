import { describe, expect, it } from 'vitest';

import { context, participant } from './fixtures';

import { RACES } from '@/data/library/races';
import { ParticipantSide } from '@/lib/constants/battle';
import { bonusActionMutation } from '@/lib/server/battles/mutations/bonus-action/bonus-action-mutation';
import { resolved } from '@/lib/utils/abilities/__tests__/fixtures';
import { isActive } from '@/lib/utils/abilities/engine/core/participants';
import { type Ruleset } from '@/lib/utils/rules';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { BattleParticipant } from '@/types/battle';

const expert = RACES.find((r) => r.key === 'dark-elves')?.levels[2];

const [sacrifice] = (expert?.abilities ?? []).map((a) =>
    resolved(a, { id: 'racial-dark-elves-expert' })
);

const allyOnly = resolved(
    { ...expert?.abilities[0], id: 'ally-only', targetSide: 'ally' } as never,
    { id: 'test' }
);

const heroOf = (hp = 100): BattleParticipant => {
    const base = participant('hero', { controlledBy: 'user-1' });

    return {
        ...base,
        combatStats: { ...base.combatStats, maxHp: 100, currentHp: hp },
        battleData: {
            ...base.battleData,
            resolvedAbilities: [sacrifice, allyOnly],
        },
    };
};

const mate = (over: Partial<BattleParticipant['combatStats']> = {}) => {
    const p = participant('mate', { controlledBy: 'user-2' });

    return { ...p, combatStats: { ...p.combatStats, ...over } };
};

const foe = participant('foe', {
    side: ParticipantSide.ENEMY,
    controlledBy: 'dm',
});

const D20: Ruleset = {
    ...DEFAULT_RULES,
    system: { key: 'dnd5e' },
    deathSaves: { ...DEFAULT_RULES.deathSaves, enabled: true },
};

const sceneOf = (ps: BattleParticipant[]) => {
    const base = context({ participants: ps });

    return { ...base, meta: { ...base.meta, rules: D20 } };
};

const use = (
    ps: BattleParticipant[],
    ability: typeof sacrifice,
    targetIds: string[] = []
) =>
    bonusActionMutation(sceneOf(ps), {
        participantId: 'hero',
        abilityKey: ability.key,
        targetParticipantIds: targetIds,
    });

const byId = (ps: BattleParticipant[], id: string) =>
    ps.find((p) => p.basicInfo.id === id) as BattleParticipant;

const unit = (id: string, hp: number, maxHp: number) => {
    const p = participant(id, { sourceType: 'unit', controlledBy: 'dm' });

    return { ...p, combatStats: { ...p.combatStats, maxHp, currentHp: hp } };
};

const typed = (p: BattleParticipant, creatureType: string): BattleParticipant => ({
    ...p,
    abilities: { ...p.abilities, creatureType },
});

const stacksOf = (ps: BattleParticipant[]) =>
    byId(ps, 'hero').battleData.activeEffects.filter((e) =>
        e.abilityKey?.startsWith(sacrifice.key)
    );

describe('Blood Sacrifice (allyOrSelf, stackable, self or ally pays)', () => {
    it('the hero can pay himself: loses 10% of max HP, gets one stack, spends the bonus action', async () => {
        expect(sacrifice.targetSide).toBe('allyOrSelf');

        const out = await use([heroOf(), foe], sacrifice, ['hero']);

        expect(byId(out.participants, 'hero').combatStats.currentHp).toBe(90);
        expect(stacksOf(out.participants)).toHaveLength(1);
        expect(
            byId(out.participants, 'hero').actionFlags.hasUsedBonusAction
        ).toBe(true);
    });

    it('a chosen ally pays 10% of its own max HP and the hero keeps his HP', async () => {
        const out = await use(
            [heroOf(), mate({ maxHp: 60, currentHp: 60 }), foe],
            sacrifice,
            ['mate']
        );

        expect(byId(out.participants, 'mate').combatStats.currentHp).toBe(54);
        expect(byId(out.participants, 'hero').combatStats.currentHp).toBe(100);
        expect(stacksOf(out.participants)).toHaveLength(1);
    });

    it('two uses on consecutive turns stack, with no cooldown', async () => {
        const first = await use([heroOf(), mate(), foe], sacrifice, ['mate']);

        const reset = first.participants.map((p) => ({
            ...p,
            actionFlags: { ...p.actionFlags, hasUsedBonusAction: false },
        }));

        const second = await use(
            reset,
            sacrifice,
            ['hero']
        );

        expect(stacksOf(second.participants)).toHaveLength(2);
        expect(byId(second.participants, 'hero').combatStats.currentHp).toBe(90);
    });

    it('a character paying down to 0 HP goes to death saves, not dead', async () => {
        const out = await use(
            [heroOf(), mate({ currentHp: 2, maxHp: 20 }), foe],
            sacrifice,
            ['mate']
        );

        const m = byId(out.participants, 'mate');

        expect(m.combatStats.currentHp).toBe(0);
        expect(m.combatStats.status).toBe('unconscious');
        expect(m.battleData.dying).toBe(true);
        expect(stacksOf(out.participants)).toHaveLength(1);
    });

    it('a unit paying down to 0 HP dies by the normal rule', async () => {
        const out = await use(
            [heroOf(), unit('gob-ally', 1, 30), foe],
            sacrifice,
            ['gob-ally']
        );

        const u = byId(out.participants, 'gob-ally');

        expect(u.combatStats.currentHp).toBe(0);
        expect(u.combatStats.status).toBe('dead');
    });

    it('the hero paying himself to 0 HP goes to death saves', async () => {
        const out = await use([heroOf(10), foe], sacrifice, ['hero']);

        const h = byId(out.participants, 'hero');

        expect(h.combatStats.currentHp).toBe(0);
        expect(h.combatStats.status).toBe('unconscious');
        expect(h.battleData.dying).toBe(true);
    });

    it('has no self-HP gate: usable at 1 HP', async () => {
        const out = await use([heroOf(1), foe], sacrifice, ['hero']);

        expect(byId(out.participants, 'hero').combatStats.currentHp).toBe(0);
    });

    it('temp HP absorbs the cost first', async () => {
        const out = await use(
            [heroOf(), mate({ tempHp: 50, currentHp: 20, maxHp: 20 }), foe],
            sacrifice,
            ['mate']
        );

        expect(byId(out.participants, 'mate').combatStats.currentHp).toBe(20);
        expect(isActive(byId(out.participants, 'mate'))).toBe(true);
    });

    it('rejects an empty target', async () => {
        await expect(
            use([heroOf(), mate(), foe], sacrifice, [])
        ).rejects.toThrow(expect.objectContaining({ code: 'invalid_target' }));
    });

    it('rejects an enemy as the payer', async () => {
        await expect(
            use([heroOf(), mate(), foe], sacrifice, ['foe'])
        ).rejects.toThrow(expect.objectContaining({ code: 'invalid_target' }));
    });

    it('rejects an ally that is already down', async () => {
        await expect(
            use(
                [
                    heroOf(),
                    mate({ currentHp: 0, status: 'dead' } as never),
                    foe,
                ],
                sacrifice,
                ['mate']
            )
        ).rejects.toThrow(expect.objectContaining({ code: 'invalid_target' }));
    });

    it.each(['undead', 'construct', 'elemental'])(
        'rejects a %s ally as the payer and spends nothing',
        async (creatureType) => {
            const bloodless = typed(unit('bones', 30, 30), creatureType);

            await expect(
                use([heroOf(), bloodless, foe], sacrifice, ['bones'])
            ).rejects.toThrow(
                expect.objectContaining({ code: 'invalid_target' })
            );
        }
    );

    it('accepts a living summoned creature and another player hero as payers', async () => {
        const wolf = typed(unit('wolf', 40, 40), 'beast');

        const out = await use(
            [heroOf(), wolf, mate({ maxHp: 60, currentHp: 60 }), foe],
            sacrifice,
            ['wolf']
        );

        expect(byId(out.participants, 'wolf').combatStats.currentHp).toBe(36);

        const other = await use(
            [heroOf(), wolf, mate({ maxHp: 60, currentHp: 60 }), foe],
            sacrifice,
            ['mate']
        );

        expect(byId(other.participants, 'mate').combatStats.currentHp).toBe(54);
    });

    it('a bloodless hero cannot pay himself either', async () => {
        const undeadHero = typed(heroOf(), 'undead');

        await expect(use([undeadHero, foe], sacrifice, ['hero'])).rejects.toThrow(
            expect.objectContaining({ code: 'invalid_target' })
        );
    });

    it('a plain ally-side ability still excludes the hero himself', async () => {
        await expect(
            use([heroOf(), mate(), foe], allyOnly, ['hero'])
        ).rejects.toThrow(expect.objectContaining({ code: 'invalid_target' }));

        await expect(
            use([heroOf(), mate(), foe], allyOnly, ['mate'])
        ).resolves.toBeDefined();
    });
});

describe('use-time self HP gate', () => {
    it('only the self-HP part of a mixed condition is judged at use time', async () => {
        const mixed = resolved({
            id: 'mixed',
            trigger: { event: 'bonusAction' },
            condition: {
                type: 'all',
                conditions: [
                    { type: 'hpAbove', who: 'self', percent: 50 },
                    { type: 'inLight', who: 'self', level: 'bright' },
                ],
            },
            effects: [{ kind: 'dealDamage', amount: 1, target: 'self' }],
        } as never);

        const withMixed = (hp: number) => ({
            ...heroOf(hp),
            battleData: {
                ...heroOf(hp).battleData,
                resolvedAbilities: [mixed],
            },
        });

        const run = (hp: number) =>
            bonusActionMutation(
                context({ participants: [withMixed(hp), foe] }),
                {
                    participantId: 'hero',
                    abilityKey: mixed.key,
                    targetParticipantIds: [],
                }
            );

        await expect(run(80)).resolves.toBeDefined();
        await expect(run(40)).rejects.toThrow(
            expect.objectContaining({ code: 'action_rejected' })
        );
    });
});
