import type { Spell } from '@prisma/client';
import { describe, expect, it } from 'vitest';

import '@/lib/server/systems/registry';
import { CombatStatus, ParticipantSide } from '@/lib/constants/battle';
import {
    context,
    participant,
} from '@/lib/server/battles/__tests__/mutations/fixtures';
import { createCounterWindowMutation } from '@/lib/server/battles/mutations/counter-window/counter-window-mutation';
import { createSpellMutation } from '@/lib/server/battles/mutations/spell/spell-mutation';
import { battleErrorResponse } from '@/lib/server/battles/run-mutation';
import { makeEffect } from '@/lib/utils/abilities/__tests__/fixtures';
import { counterPendingOf } from '@/lib/utils/battle/counter/pending';
import { fogHiddenForPlayers } from '@/lib/utils/battle/fog/participant-visibility';
import type { BattleMutationContext } from '@/lib/utils/battle/pipeline/run-battle-mutation';
import { initialRules } from '@/lib/utils/rules/initial-rules';
import { parseRules, type Ruleset } from '@/lib/utils/rules/schema';
import { DEFAULT_CHARACTERISTICS } from '@/systems/wfrp/rules/characteristics/keys';
import { wfrpAbilitiesOf } from '@/systems/wfrp/rules/combat/participant';
import { WFRP_RULES } from '@/systems/wfrp/rules/rules-preset';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig, FogState } from '@/types/battle-grid';

const D20 = parseRules(initialRules({ key: 'dnd5e' }));

const VISION = 3;

const FOG: FogState = { mode: 'vision', revealed: [], visionRadius: VISION };

const MAP: BattleMapConfig = {
    cols: 30,
    rows: 10,
    background: null,
    opacity: 0.3,
};

const FULL_HP = 20;

const row = (over: Record<string, unknown> = {}) =>
    ({
        id: 's1',
        campaignId: 'c1',
        name: 'Bolt',
        level: 0,
        groupId: null,
        icon: null,
        dice: 1,
        dieSides: 6,
        cost: 'action',
        casting: { magic: { cn: 0, kind: 'arcane', overcast: null } },
        targeting: { kind: 'enemy' },
        resolution: { kind: 'auto' },
        spellEffects: [
            {
                kind: 'dealDamage',
                amount: { spellRoll: 100 },
                damageType: 'fire',
            },
        ],
        raceModifiers: [],
        ...over,
    }) as unknown as Spell;

const area = (over: Record<string, unknown> = {}) =>
    row({
        targeting: { kind: 'area', side: 'enemy', maxTargets: 3, ...over },
    });

const at = (p: BattleParticipant, x: number, y = 2): BattleParticipant => ({
    ...p,
    battleData: { ...p.battleData, position: { x, y } },
});

const withEffect = (
    p: BattleParticipant,
    effect: Parameters<typeof makeEffect>[1]
): BattleParticipant => ({
    ...p,
    battleData: {
        ...p.battleData,
        activeEffects: [makeEffect('fx', effect)],
    },
});

const fallen = (p: BattleParticipant): BattleParticipant => ({
    ...p,
    combatStats: {
        ...p.combatStats,
        currentHp: 0,
        status: CombatStatus.UNCONSCIOUS,
    },
});

const casterOf = (rules: Ruleset): BattleParticipant => {
    const p = participant(
        'hero',
        { controlledBy: 'user-1' },
        { spellcasting: { spellSlots: {}, knownSpells: ['s1'] } }
    );

    return rules === WFRP_RULES
        ? {
              ...p,
              abilities: {
                  ...p.abilities,
                  ...wfrpAbilitiesOf({
                      ...DEFAULT_CHARACTERISTICS,
                      base: { ...DEFAULT_CHARACTERISTICS.base, int: 60 },
                      skillAdvances: { 'language:magick': 20 },
                  }),
              },
          }
        : p;
};

const foe = (id: string) =>
    participant(id, { side: ParticipantSide.ENEMY, controlledBy: 'dm' });

const near = at(foe('near'), 3);

const far = at(foe('far'), 20);

const further = at(foe('further'), 22);

type Over = Partial<BattleMutationContext> & {
    map?: BattleMapConfig | null;
    fog?: FogState;
};

const contextOf = (
    rules: Ruleset,
    participants: BattleParticipant[],
    { map = MAP, fog = FOG, ...over }: Over = {}
): BattleMutationContext => {
    const ctx = context({ participants, rng: () => 0.5, ...over });

    return {
        ...ctx,
        meta: {
            ...ctx.meta,
            rules,
            map,
            mapState: { removedEdges: [], doors: {}, fog },
        },
    };
};

const mutation = (spell: Spell) =>
    createSpellMutation({
        loadSpell: async () => spell,
        loadPool: async () => ({ units: [], races: [] }),
    });

const request = (rules: Ruleset, body: Record<string, unknown>) =>
    ({
        casterId: 'hero',
        spellId: 's1',
        targetIds: [],
        diceRolls: [4],
        ...(rules === WFRP_RULES && { castRoll: 12 }),
        ...body,
    }) as never;

const cast = (
    rules: Ruleset,
    spell: Spell,
    participants: BattleParticipant[],
    body: Record<string, unknown>,
    over?: Over
) =>
    mutation(spell)(
        contextOf(rules, participants, over),
        request(rules, body)
    );

const answer = (run: Promise<unknown>) =>
    run.then(
        () => 'accepted',
        (e: { code?: string; message?: string; params?: unknown }) => ({
            code: e.code,
            message: e.message,
            params: e.params,
        })
    );

const UNKNOWN = {
    code: 'invalid_target',
    message: 'battleActions.spell.target.targetMissing',
    params: undefined,
};

const hurt = (out: { participants: BattleParticipant[] }) =>
    out.participants
        .filter((p) => p.combatStats.currentHp < FULL_HP)
        .map((p) => p.basicInfo.id);

describe.each([
    ['d20', D20],
    ['wfrp', WFRP_RULES],
])('%s: a spell aimed by id at an enemy in the fog', (_name, rules) => {
    const hero = at(casterOf(rules), 1);

    const party = [hero, near, far, further];

    it('the fixture hides exactly the far enemies from the players', () => {
        expect([
            ...fogHiddenForPlayers({ map: MAP, fog: FOG }, party),
        ]).toEqual(['far', 'further']);
    });

    it.each([
        ['one target', row(), ['far']],
        ['one hidden among several', area(), ['near', 'far']],
        ['several shots', area({ projectiles: true }), ['near', 'far', 'far']],
        [
            'the first target of a chain',
            area({ chain: true, maxTargets: 2 }),
            ['far'],
        ],
        [
            'out of range as well',
            row({ targeting: { kind: 'enemy', range: 20 } }),
            ['far'],
        ],
    ])('%s: the answer for an unknown target', async (_n, spell, targetIds) => {
        const ghosts = targetIds.map((id) => (id === 'near' ? id : 'ghost'));

        expect(await answer(cast(rules, spell, party, { targetIds }))).toEqual(
            UNKNOWN
        );
        expect(
            await answer(cast(rules, spell, party, { targetIds: ghosts }))
        ).toEqual(UNKNOWN);
    });

    it('a preview gives nothing away either', async () => {
        expect(
            await answer(
                cast(rules, row(), party, { targetIds: ['far'], preview: true })
            )
        ).toEqual(UNKNOWN);
    });

    it('a visible enemy is hit', async () => {
        const out = await cast(rules, row(), party, { targetIds: ['near'] });

        expect(hurt(out)).toEqual(['near']);
    });

    it('the DM is not refused', async () => {
        const out = await cast(
            rules,
            row(),
            party,
            { targetIds: ['far'] },
            { isDM: true, userId: 'dm' }
        );

        expect(hurt(out)).toEqual(['far']);
    });

    it.each([
        ['another player', 'user-2'],
        ['the DM on the side of the players', 'dm'],
    ])('an enemy seen only by a hero of %s is hit', async (_n, controlledBy) => {
        const scout = at(participant('scout', { controlledBy }), 19);

        const out = await cast(rules, row(), [...party, scout], {
            targetIds: ['far'],
        });

        expect(hurt(out)).toEqual(['far']);
    });

    it.each<[string, Over]>([
        ['without a map', { map: null }],
        ['with the fog off', { fog: { ...FOG, mode: 'off' } }],
        [
            'on a cell the DM revealed',
            { fog: { ...FOG, mode: 'reveal', revealed: [[2, 18, 24]] } },
        ],
    ])('%s nothing changes', async (_n, over) => {
        const out = await cast(
            rules,
            row(),
            party,
            { targetIds: ['far'] },
            over
        );

        expect(hurt(out)).toEqual(['far']);
    });

    it('an ally out of sight and the caster stay targets', async () => {
        const heal = row({
            targeting: { kind: 'ally' },
            spellEffects: [{ kind: 'heal', amount: { spellRoll: 100 } }],
        });

        const ally = at(participant('ally', { controlledBy: 'dm' }), 28);

        for (const id of ['ally', 'hero'])
            expect(
                await answer(
                    cast(rules, heal, [...party, ally], { targetIds: [id] })
                )
            ).toBe('accepted');
    });

    it('a template hits everybody inside, also when the ids come with it', async () => {
        const blast = row({
            targeting: {
                kind: 'template',
                shape: 'circle',
                size: 15,
                side: 'all',
                maxTargets: 10,
            },
        });

        for (const targetIds of [[], ['far', 'further']])
            expect(
                hurt(
                    await cast(rules, blast, party, {
                        targetIds,
                        targetCell: { x: 21, y: 2 },
                    })
                ).sort()
            ).toEqual(['far', 'further']);
    });

    it('a spell for all enemies ignores the sent ids', async () => {
        const out = await cast(
            rules,
            row({ targeting: { kind: 'allEnemies' } }),
            party,
            { targetIds: ['far'] }
        );

        expect(hurt(out)).toEqual(['near', 'far', 'further']);
    });

    it('a chain started at a visible enemy still jumps into the fog', async () => {
        const next = at(foe('next'), 5);

        const chain = area({ chain: true, maxTargets: 2 });

        expect(
            fogHiddenForPlayers({ map: MAP, fog: FOG }, [hero, near, next]).has(
                'next'
            )
        ).toBe(true);
        expect(
            hurt(
                await cast(rules, chain, [hero, near, next], {
                    targetIds: ['near'],
                })
            )
        ).toEqual(['near', 'next']);
    });

    it('a body in sight is a target, a body in the fog is not', async () => {
        const raise = row({
            targeting: { kind: 'enemy', filter: { downed: true } },
        });

        const bodies = [hero, fallen(near), fallen(far)];

        expect(
            await answer(cast(rules, raise, bodies, { targetIds: ['near'] }))
        ).toBe('accepted');
        expect(
            await answer(cast(rules, raise, bodies, { targetIds: ['far'] }))
        ).toEqual(UNKNOWN);
    });
});

describe('a refused target gives nothing away', () => {
    const hero = at(casterOf(D20), 1);

    const party = [hero, near, far];

    const both = async (
        participants: BattleParticipant[],
        spell = row(),
        body: Record<string, unknown> = {}
    ) =>
        Promise.all(
            ['far', 'ghost'].map((id) =>
                answer(
                    cast(D20, spell, participants, { targetIds: [id], ...body })
                )
            )
        );

    it.each([
        [
            'the caster may not harm anybody',
            [withEffect(hero, {
                effects: [{ type: 'no_hostile_spells', value: 1 }],
            } as never), near, far],
            row({ targeting: { kind: 'ally' } }),
        ],
        ['the wrong side', party, row({ targeting: { kind: 'ally' } })],
        [
            'an enemy in the air',
            [
                hero,
                near,
                {
                    ...far,
                    battleData: {
                        ...far.battleData,
                        airborne: { since: 1, percent: 100, name: 'Dive' },
                    },
                },
            ],
            row(),
        ],
    ])('%s', async (_n, participants, spell) => {
        const [hidden, unknown] = await both(participants, spell);

        expect(hidden).toEqual(unknown);
    });

    it('the first turn of a long cast does not tell them apart', async () => {
        const long = row({
            level: 1,
            cost: 'long',
            casting: { rounds: 2, text: '2 rounds' },
        });

        const ritualist = {
            ...hero,
            spellcasting: {
                spellSlots: { '1': { max: 1, current: 1 } },
                knownSpells: ['s1'],
            },
        };

        const [hidden, unknown] = await both([ritualist, near, far], long, {
            slotKey: '1',
        });

        expect(hidden).toEqual(unknown);
    });
});

describe('other sources of a spell', () => {
    const hero = at(casterOf(D20), 1);

    it('a spell of an item is refused like any other', async () => {
        const wand: BattleParticipant = {
            ...hero,
            spellcasting: {
                spellSlots: {},
                knownSpells: [],
                grants: [
                    {
                        key: 'wand',
                        spellId: 's1',
                        label: 'Wand',
                        pool: 'wand',
                        cost: 1,
                    },
                ],
            },
            battleData: {
                ...hero.battleData,
                pools: { wand: { label: 'Wand', max: 3, rest: 'long' } },
            },
        };

        const use = (id: string) =>
            cast(D20, row(), [wand, near, far], {
                targetIds: [id],
                grantKey: 'wand',
            });

        expect(await answer(use('far'))).toEqual(UNKNOWN);
        expect(hurt(await use('near'))).toEqual(['near']);
    });

    it('a counter answers a caster in the fog: the server named the target', async () => {
        const counter = row({
            id: 'cs',
            name: 'Counterspell',
            level: 3,
            cost: 'reaction',
            resolution: {
                kind: 'save',
                ability: 'constitution',
                onSuccess: 'none',
            },
            spellEffects: [{ kind: 'interruptCast' }],
        });

        const rows: Record<string, Spell> = {
            s1: row({ level: 1 }),
            cs: counter,
        };

        const deps = {
            loadSpell: async (id: string) => rows[id] ?? null,
            loadPool: async () => ({ units: [], races: [] }),
            loadInterruptSpells: async () => [
                { id: 'cs', name: 'Counterspell', level: 3, range: 600 },
            ],
        };

        const mage: BattleParticipant = {
            ...far,
            spellcasting: {
                spellSlots: { '1': { max: 1, current: 1 } },
                knownSpells: ['s1'],
            },
        };

        const guard: BattleParticipant = {
            ...hero,
            spellcasting: {
                spellSlots: { '3': { max: 1, current: 1 } },
                knownSpells: ['cs'],
                spellcastingAbility: 'intelligence',
            },
        };

        const opened = await createSpellMutation(deps)(
            contextOf(D20, [mage, guard], { isDM: true, userId: 'dm' }),
            {
                casterId: 'far',
                spellId: 's1',
                targetIds: ['hero'],
                diceRolls: [4],
            } as never
        );

        const pendingChoice = opened.scene?.pendingChoice ?? null;

        const ctx = contextOf(D20, opened.participants);

        const out = await createCounterWindowMutation({
            spell: (options) => createSpellMutation(deps, options),
        })(
            { ...ctx, scene: { ...ctx.scene, pendingChoice } },
            {
                action: 'cast',
                windowId: counterPendingOf(pendingChoice)?.shown.windowId,
                reactorId: 'hero',
            } as never
        );

        expect(
            out.participants.find((p) => p.basicInfo.id === 'hero')
                ?.spellcasting.spellSlots['3'].current
        ).toBe(0);
    });

    it('a cast repeated after a pause keeps its target', async () => {
        const out = await mutation(row())(
            contextOf(D20, [hero, near, far]),
            request(D20, { targetIds: ['far'] }),
            undefined,
            { seed: 1 }
        );

        expect(hurt(out)).toEqual(['far']);
    });

    it('a swallowed hero reaches its host, whatever the fog says', async () => {
        const inside = withEffect(hero, {
            offMap: { mode: 'engulfed', hostId: 'far' },
        } as never);

        expect(
            await answer(
                cast(D20, row(), [inside, near, far], { targetIds: ['far'] })
            )
        ).toBe('accepted');
    });

    it('a creature off the map keeps its own answer', async () => {
        const banished = withEffect(far, {
            offMap: { mode: 'banish' },
        } as never);

        expect(
            await answer(
                cast(D20, row(), [hero, near, banished], { targetIds: ['far'] })
            )
        ).toMatchObject({ message: expect.not.stringMatching(/targetMissing/) });
    });

    it('answers 422', async () => {
        const err = await cast(D20, row(), [hero, near, far], {
            targetIds: ['far'],
        }).catch((e: unknown) => e);

        expect(battleErrorResponse(err).status).toBe(422);
    });
});
