import { describe, expect, it } from 'vitest';

import { ParticipantSide } from '@/lib/constants/battle';
import { resolved } from '@/lib/utils/abilities/__tests__/fixtures';
import {
    CLAWS,
    placed,
    testMap,
} from '@/lib/utils/battle/__tests__/fixtures/placed';
import { rollModeReasons } from '@/lib/utils/battle/attack/bonus';
import { seesFrightSource } from '@/lib/utils/battle/conditions/frightened';
import { frightenedBlocksMove } from '@/lib/utils/battle/grid/movement/move-block';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { applyCondition5e } from '@/systems/d20/rules/conditions/apply';
import type { Condition5eKey } from '@/systems/d20/rules/conditions/keys';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle/grid';

const give = (
    ps: BattleParticipant[],
    id: string,
    key: Condition5eKey,
    sourceId: string
) =>
    applyCondition5e(ps, id, {
        key,
        rounds: 5,
        source: { participantId: sourceId, name: sourceId },
        sourceName: sourceId,
        timedKey: key,
        round: 1,
        rules: DEFAULT_RULES,
    }).participants;

const scene = () =>
    give(
        [
            placed('bearer', {
                side: ParticipantSide.ALLY,
                at: { x: 5, y: 0 },
            }),
            placed('src', { at: { x: 0, y: 0 } }),
            placed('other', { at: { x: 9, y: 9 } }),
        ],
        'bearer',
        'frightened',
        'src'
    );

const by = (ps: BattleParticipant[], id: string) =>
    ps.find((p) => p.basicInfo.id === id) as BattleParticipant;

const disadvantage = (ps: BattleParticipant[], map?: BattleMapConfig) =>
    rollModeReasons(by(ps, 'bearer'), CLAWS, ps, {
        rules: DEFAULT_RULES,
        targetId: 'other',
        map,
    }).disadvantage;

const fog = (key: string): BattleMapConfig =>
    testMap(10, 10, {
        terrain: { [key]: { kind: 'hazard', obscured: true } },
    });

describe('frightened needs a visible source', () => {
    it('visible source imposes disadvantage', () => {
        expect(disadvantage(scene(), testMap())).toHaveLength(1);
    });

    it('no map and a visible source still imposes disadvantage', () => {
        expect(disadvantage(scene())).toHaveLength(1);
    });

    it('invisible source: no disadvantage', () => {
        const ps = give(scene(), 'src', 'invisible', 'src');

        expect(disadvantage(ps, testMap())).toEqual([]);
    });

    it('wall between bearer and source: no disadvantage', () => {
        expect(
            disadvantage(scene(), testMap(10, 10, { walls: ['2:0:e'] }))
        ).toEqual([]);
    });

    it('source in an obscured cell: no disadvantage', () => {
        expect(disadvantage(scene(), fog('0:0'))).toEqual([]);
    });

    it('blinded bearer: no disadvantage', () => {
        const ps = give(scene(), 'bearer', 'blinded', 'other');

        expect(disadvantage(ps, testMap())).toEqual([
            { message: 'battleCommon.conditions.blinded.label' },
        ]);
    });

    it('seesFrightSource matches the same rules', () => {
        const ps = scene();

        expect(
            seesFrightSource(
                testMap(),
                by(ps, 'bearer'),
                by(ps, 'src'),
                undefined,
                { cellFeet: 5 }
            )
        ).toBe(true);
        expect(
            seesFrightSource(
                fog('0:0'),
                by(ps, 'bearer'),
                by(ps, 'src'),
                undefined,
                { cellFeet: 5 }
            )
        ).toBe(false);
    });
});

describe('frightenedBlocksMove with sight', () => {
    const to = { x: 4, y: 0 };

    it('blocks moving closer to a visible source', () => {
        const ps = scene();

        expect(
            frightenedBlocksMove(testMap(), ps, by(ps, 'bearer'), to, 5)
        ).toBe(true);
    });

    it('allows moving closer to an unseen source', () => {
        const ps = give(scene(), 'src', 'invisible', 'src');

        expect(
            frightenedBlocksMove(testMap(), ps, by(ps, 'bearer'), to, 5)
        ).toBe(false);
    });
});

describe('frightened sight with light', () => {
    const dark = (key: string) =>
        testMap(10, 10, {
            terrain: { [key]: { kind: 'hazard', light: 'darkness' } },
        });

    it('a source in magical darkness is not seen', () => {
        const ps = scene();

        expect(
            seesFrightSource(dark('0:0'), by(ps, 'bearer'), by(ps, 'src'), ps, {
                cellFeet: 5,
            })
        ).toBe(false);
        expect(
            seesFrightSource(
                testMap(10, 10),
                by(ps, 'bearer'),
                by(ps, 'src'),
                ps,
                { cellFeet: 5 }
            )
        ).toBe(true);
    });
});

describe('frightened sight in obscured terrain', () => {
    const obscured = testMap(10, 10, {
        terrain: { '0:0': { kind: 'difficult', obscured: true } },
    });

    const withSense = (sense: string) =>
        give(
            [
                placed('bearer', {
                    side: ParticipantSide.ALLY,
                    at: { x: 5, y: 0 },
                    abilities: [
                        resolved({
                            trigger: { event: 'passive' },
                            effects: [
                                {
                                    kind: 'flag',
                                    flag: 'sense',
                                    sense,
                                    range: 60,
                                } as never,
                            ],
                        }),
                    ],
                }),
                placed('src', { at: { x: 0, y: 0 } }),
            ],
            'bearer',
            'frightened',
            'src'
        );

    it('blindsight or truesight sees a source standing in obscured terrain', () => {
        for (const sense of ['blindsight', 'truesight']) {
            const ps = withSense(sense);

            expect(
                seesFrightSource(
                    obscured,
                    by(ps, 'bearer'),
                    by(ps, 'src'),
                    ps,
                    { cellFeet: 5 }
                )
            ).toBe(true);
        }

        const plain = scene();

        expect(
            seesFrightSource(
                obscured,
                by(plain, 'bearer'),
                by(plain, 'src'),
                plain,
                { cellFeet: 5 }
            )
        ).toBe(false);
    });
});
