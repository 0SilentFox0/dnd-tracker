import { describe, expect, it } from 'vitest';

import '@/lib/test/install-systems';
import { ParticipantSide } from '@/lib/constants/battle';
import { scaleAbilities, withScales } from '@/lib/utils/abilities/build/scales';
import { collectModifiers } from '@/lib/utils/abilities/engine/core/collect-modifiers';
import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import { createBattleParticipantFromUnit } from '@/lib/utils/battle/participant/sources/from-unit';
import { refreshFromSource } from '@/lib/utils/battle/participant/sources/refresh-from-source';
import type { UnitFromPrisma } from '@/lib/utils/battle/types/participant';
import {
    redactParticipantsForViewer,
    redactPatchesForViewer,
} from '@/lib/utils/battle/view/redaction/redact-participants';
import { redactLogForPlayers } from '@/lib/utils/battle/view/redaction/visibility';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { withoutMechanics } from '@/lib/utils/rules/mechanics/without-mechanics';
import {
    type Scale,
    SCALE_COLORS,
    ScaleSchema,
} from '@/lib/utils/rules/scales/schema';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { BattleParticipant } from '@/types/battle';

const scale = (over: Partial<Scale> = {}): Scale =>
    ScaleSchema.parse({
        id: 'fatigue',
        name: 'Fatigue',
        enabled: true,
        color: SCALE_COLORS[0],
        appliesTo: 'all',
        min: 0,
        max: 6,
        start: 1,
        visibleTo: 'allies',
        keep: 'always',
        recovery: [],
        fear: false,
        thresholds: [],
        ...over,
    });

const rulesWith = (...list: Scale[]): Ruleset => ({
    ...DEFAULT_RULES,
    scales: { list },
});

const valueOf = (p: BattleParticipant, id = 'fatigue') =>
    p.battleData.scales?.[id]?.value;

describe('withScales', () => {
    const rules = rulesWith(scale());

    const build = (
        row: object,
        r = rules,
        who: 'heroes' | 'units' = 'heroes'
    ) => withScales(createMockParticipant(), row, r, who);

    it('takes the kept value, then the own start, then the start of the scale', () => {
        const characteristics = { ext: { scales: { fatigue: 3 } } };

        expect(
            valueOf(
                build({
                    resources: { scales: { fatigue: 5 } },
                    characteristics,
                })
            )
        ).toBe(5);
        expect(valueOf(build({ characteristics }))).toBe(3);
        expect(valueOf(build({}))).toBe(1);
    });

    it('ignores the kept value of a scale that starts anew each battle', () => {
        const p = build(
            { resources: { scales: { fatigue: 5 } } },
            rulesWith(scale({ keep: 'battle' }))
        );

        expect(valueOf(p)).toBe(1);
    });

    it('clamps to the bounds and keeps them beside the value', () => {
        const p = build({ resources: { scales: { fatigue: 50 } } });

        expect(p.battleData.scales?.fatigue).toEqual({
            value: 6,
            min: 0,
            max: 6,
        });
    });

    it.each([
        ['all', 'heroes', true],
        ['all', 'units', true],
        ['heroes', 'heroes', true],
        ['heroes', 'units', false],
        ['units', 'heroes', false],
        ['units', 'units', true],
    ] as const)('appliesTo %s for %s', (appliesTo, who, has) => {
        const p = build({}, rulesWith(scale({ appliesTo })), who);

        expect(valueOf(p) !== undefined).toBe(has);
    });

    it('leaves the participant alone without an enabled scale', () => {
        const p = createMockParticipant();

        expect(
            withScales(p, {}, rulesWith(scale({ enabled: false })), 'heroes')
        ).toBe(p);
    });
});

describe('thresholds', () => {
    const tired = scale({
        thresholds: [
            {
                id: 'worn',
                name: 'Worn out',
                when: 'atLeast',
                value: 3,
                effects: [
                    { kind: 'modifyStat', stat: 'speed', flat: -2 },
                ] as never,
            },
            {
                id: 'empty',
                name: 'Nothing',
                when: 'atMost',
                value: 0,
                effects: [],
            },
        ],
    });

    it('become passive abilities of who the scale applies to', () => {
        const [ability, ...rest] = scaleAbilities(rulesWith(tired), 'units');

        expect(rest).toEqual([]);
        expect(ability).toMatchObject({
            key: 'scale:fatigue:worn',
            source: { type: 'scale', id: 'fatigue', name: 'Fatigue' },
            condition: { type: 'scaleAtLeast', scale: 'fatigue', value: 3 },
        });
    });

    it('turns atMost into the negation of the next value', () => {
        const calm = scale({
            thresholds: [{ ...tired.thresholds[0]!, when: 'atMost', value: 2 }],
        });

        expect(scaleAbilities(rulesWith(calm), 'heroes')[0]?.condition).toEqual(
            {
                type: 'not',
                condition: {
                    type: 'scaleAtLeast',
                    who: 'self',
                    scale: 'fatigue',
                    value: 3,
                },
            }
        );
    });
});

describe('a reached threshold', () => {
    const rules = rulesWith(
        scale({
            thresholds: [
                {
                    id: 'worn',
                    name: 'Worn out',
                    when: 'atLeast',
                    value: 3,
                    effects: [
                        { kind: 'modifyStat', stat: 'attackBonus', flat: -2 },
                        { kind: 'modifyStat', stat: 'speed', flat: -2 },
                    ] as never,
                },
            ],
        })
    );

    const at = (fatigue: number) => {
        const base = createMockParticipant();

        const p = {
            ...base,
            battleData: {
                ...base.battleData,
                resolvedAbilities: scaleAbilities(rules, 'heroes'),
                scales: { fatigue: { value: fatigue, min: 0, max: 6 } },
            },
        };

        return (['attackBonus', 'speed'] as const).map(
            (stat) => collectModifiers([p], p.basicInfo.id, { stat }).flat
        );
    };

    it('works from its number and goes when the number drops', () => {
        expect(at(3)).toEqual([-2, -2]);
        expect(at(2)).toEqual([0, 0]);
    });
});

const unit = {
    id: 'u1',
    name: 'Orc',
    raceId: null,
    level: 1,
    strength: 10,
    dexterity: 10,
    constitution: 10,
    intelligence: 10,
    wisdom: 10,
    charisma: 10,
    armorClass: 12,
    initiative: 0,
    speed: 30,
    maxHp: 7,
    proficiencyBonus: 2,
    attacks: [],
    knownSpells: [],
    immunities: [],
    abilities: [],
    characteristics: { ext: { scales: { fatigue: 4 } } },
} as unknown as UnitFromPrisma;

describe('a unit', () => {
    const rules = rulesWith(scale({ appliesTo: 'units' }));

    const built = (r = rules) =>
        createBattleParticipantFromUnit(
            unit,
            'b1',
            ParticipantSide.ENEMY,
            1,
            {},
            r
        );

    it('carries its own start value', async () => {
        expect(valueOf(await built())).toBe(4);
    });

    it('has no scales where mechanics must not reach', async () => {
        expect((await built(withoutMechanics(rules))).battleData.scales).toBe(
            undefined
        );
    });

    it('keeps the live number when the source is refreshed', async () => {
        const fresh = await built();

        const live = {
            ...fresh,
            battleData: {
                ...fresh.battleData,
                scales: { fatigue: { value: 2, min: 0, max: 6 } },
            },
        };

        expect(valueOf(refreshFromSource(live, fresh))).toBe(2);
    });
});

describe('hidden numbers', () => {
    const rules = rulesWith(
        scale({ id: 'open', visibleTo: 'all' }),
        scale({ id: 'ours', visibleTo: 'allies' }),
        scale({ id: 'secret', visibleTo: 'dm' })
    );

    const scales = Object.fromEntries(
        ['open', 'ours', 'secret', 'gone'].map((id) => [
            id,
            { value: 2, min: 0, max: 6 },
        ])
    );

    const participant = (
        side: ParticipantSide,
        controlledBy: string
    ): BattleParticipant => {
        const p = createMockParticipant();

        return {
            ...p,
            basicInfo: { ...p.basicInfo, side, controlledBy },
            battleData: {
                ...p.battleData,
                scales,
                pendingChecks: [
                    {
                        id: 'c',
                        ownerId: p.basicInfo.id,
                        abilityKey: 'a',
                        effectIndex: 0,
                        scale: 'secret',
                        event: { type: 'roundStart' },
                        round: 1,
                        depth: 0,
                        dice: '1d10',
                        bonus: 2,
                        atLeast: 11,
                    },
                ],
            },
        };
    };

    const viewer = {
        userId: 'me',
        isDM: false,
        readOnly: false,
        canSeeEnemyHp: false,
    };

    const seenBy = (side: ParticipantSide, owner: string) =>
        Object.keys(
            redactParticipantsForViewer(
                viewer,
                [participant(side, owner)],
                rules
            )[0]!.battleData.scales ?? {}
        );

    it('shows a player what each visibility allows', () => {
        expect(seenBy(ParticipantSide.ALLY, 'me')).toEqual(['open', 'ours']);
        expect(seenBy(ParticipantSide.ALLY, 'other')).toEqual(['open', 'ours']);
        expect(seenBy(ParticipantSide.ENEMY, 'dm')).toEqual(['open']);
    });

    it('shows the DM everything', () => {
        const all = [participant(ParticipantSide.ENEMY, 'dm')];

        expect(
            redactParticipantsForViewer({ ...viewer, isDM: true }, all, rules)
        ).toBe(all);
    });

    it('cuts the bonus of a check counted from a secret scale', () => {
        const [own] = redactParticipantsForViewer(
            viewer,
            [participant(ParticipantSide.ALLY, 'me')],
            rules
        );

        expect(own!.battleData.pendingChecks?.[0]).toMatchObject({ bonus: 0 });
    });

    it.each([
        [ParticipantSide.ALLY, ['open', 'ours']],
        [ParticipantSide.ENEMY, ['open']],
    ])('filters the patches of %s', (side, ids) => {
        const owner = participant(side, 'dm');

        const [patch] = redactPatchesForViewer(
            viewer,
            [{ id: owner.basicInfo.id, battleData: { scales } }],
            [owner],
            rules
        );

        expect(Object.keys(patch!.battleData!.scales!)).toEqual(ids);
    });

    it.each([
        ['dm', ParticipantSide.ALLY, false],
        ['all', ParticipantSide.ENEMY, true],
        ['allies', ParticipantSide.ENEMY, false],
        ['allies', ParticipantSide.ALLY, true],
        [undefined, ParticipantSide.ALLY, false],
    ])('log line with veil %s about an %s', (veil, side, told) => {
        const target = participant(side, 'x');

        const line = {
            message: 'abilityText.log.changeScale',
            params: {
                target: target.basicInfo.name,
                scale: 'Fatigue',
                from: 1,
                to: 3,
                ...(veil && { veil }),
            },
        };

        const { entries } = redactLogForPlayers(
            [
                {
                    id: 'e',
                    actorId: target.basicInfo.id,
                    actorName: target.basicInfo.name,
                    targets: [],
                    log: [line],
                    resultText: '',
                } as never,
            ],
            {
                participants: [target],
                rules,
                knownLog: [],
            } as never
        );

        expect(JSON.stringify(entries[0]!.log).includes('"to":3')).toBe(told);
    });
});

describe('a threshold of a DM scale', () => {
    const named = (visibleTo: Scale['visibleTo']) =>
        scaleAbilities(
            rulesWith(
                scale({
                    visibleTo,
                    thresholds: [
                        {
                            id: 't',
                            name: 'Secret threshold',
                            when: 'atLeast',
                            value: 1,
                            effects: [
                                {
                                    kind: 'modifyStat',
                                    stat: 'attackBonus',
                                    flat: -1,
                                },
                            ],
                        },
                    ] as Scale['thresholds'],
                })
            ),
            'heroes'
        ).map((a) => a.name);

    it('goes by the name of the scale, an open one by its own', () => {
        expect(named('dm')).toEqual(['Fatigue']);
        expect(named('allies')).toEqual(['Secret threshold']);
    });
});
