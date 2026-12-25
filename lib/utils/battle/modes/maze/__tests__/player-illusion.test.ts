import { describe, expect, it } from 'vitest';

import { mazeOf } from './fixtures';

import { ParticipantSide, ParticipantSourceType } from '@/lib/constants/battle';
import { deriveMazeView } from '@/lib/utils/battle/modes/maze';
import { mazeOpEvent } from '@/lib/utils/battle/modes/maze/illusion';
import { MAZE_TEXTS } from '@/lib/utils/battle/modes/maze/texts';
import {
    creature,
    DM,
    get,
    mutate,
    personalOf,
    type State,
} from '@/lib/utils/battle/pipeline/__tests__/helpers/secrets';
import { redactionCtxOf } from '@/lib/utils/battle/pipeline/redaction-ctx';
import { redactLogForPlayers } from '@/lib/utils/battle/view';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { ActiveEffect, BattleParticipant } from '@/types/battle';
import type { BattleAction } from '@/types/battle-actions';
import type { BattleMapConfig, MazeConfig } from '@/types/battle-grid';

const zehir = creature('h1', 'u1', 1, { name: 'Zehir' });

const godric = creature('h2', 'u2', 2, {
    name: 'Godric Bold',
    avatar: 'godric.png',
    sourceId: 'char-godric',
});

const cora = creature('h3', 'u3', 3, { name: 'Cora' });

const orc = creature('foe', DM, 5, { name: 'Orc', side: ParticipantSide.ENEMY });

const party = [zehir, godric, cora, orc];

const illusionSwap: MazeConfig['illusionSwap'] = {
    pairs: [
        {
            a: 'h1',
            b: 'h2',
            aSees: { name: 'Vampire', avatar: 'v.png', unitId: 'vamp' },
            bSees: { name: 'Knight', avatar: 'k.png' },
        },
    ],
};

const mapOf = (over: Partial<MazeConfig> = {}): BattleMapConfig => ({
    cols: 10,
    rows: 8,
    background: null,
    opacity: 1,
    maze: mazeOf(over),
});

const swapped: State = { map: mapOf({ illusionSwap }), ps: party };

const plain: State = { map: mapOf(), ps: party };

const U1 = { userId: 'u1' };

const U2 = { userId: 'u2' };

const U3 = { userId: 'u3' };

const asDm = { isDM: true, userId: DM };

const SECRET = /Godric|Vampire|Knight|illusion|char-godric/;

const replace = (p: BattleParticipant): State => ({
    ...swapped,
    ps: party.map((x) => (x.basicInfo.id === p.basicInfo.id ? p : x)),
});

const hurt = (p: BattleParticipant, currentHp: number): BattleParticipant => ({
    ...p,
    combatStats: { ...p.combatStats, currentHp },
});

const hit = (currentHp: number): BattleAction =>
    ({
        id: 'e5',
        actionIndex: 5,
        round: 1,
        actorId: 'h2',
        actorName: 'Godric Bold',
        actorSide: 'ally',
        actionType: 'attack',
        targets: [{ participantId: 'h1', participantName: 'Zehir' }],
        hpChanges: [
            {
                participantId: 'h2',
                participantName: 'Godric Bold',
                oldHp: 20,
                newHp: currentHp,
                change: 20 - currentHp,
            },
        ],
        actionDetails: {},
        resultText: 'Godric Bold strikes Zehir, and Godric laughs',
        log: [
            {
                message: 'battleLog.attack.hit',
                params: { actor: 'Godric Bold', target: 'Zehir' },
            },
        ],
        timestamp: '2026-01-01',
    }) as unknown as BattleAction;

const blessing: ActiveEffect = {
    id: 'e1',
    name: 'Bless',
    type: 'buff',
    duration: 3,
    effects: [],
    source: { participantId: 'h2', name: 'Godric Bold' },
} as unknown as ActiveEffect;

const blessed = {
    ...cora,
    battleData: { ...cora.battleData, activeEffects: [blessing] },
};

describe('two heroes swapped by an illusion', () => {
    it('GET: the deceived player gets an enemy of another name, and nothing tells of the ally', () => {
        const scene = get(replace(blessed), U1);

        expect(JSON.stringify(scene)).not.toMatch(
            /Godric|godric|Knight|illusion|u2/
        );

        const [me, foe, ally] = scene.initiativeOrder;

        expect(me.basicInfo).toMatchObject({ name: 'Zehir', controlledBy: 'u1' });
        expect(foe.basicInfo).toMatchObject({
            id: 'h2',
            name: 'Vampire',
            avatar: 'v.png',
            side: ParticipantSide.ENEMY,
            controlledBy: 'dm',
            sourceType: ParticipantSourceType.UNIT,
            sourceId: 'vamp',
        });
        expect(foe.combatStats.armorClass).toBe(0);
        expect(foe.battleData.attacks).toEqual([]);
        expect(ally.battleData.activeEffects[0].source?.name).toBe('Vampire');
    });

    it('GET: the rest of the party sees the heroes and hears nothing of the illusion', () => {
        const scene = get(swapped, U3);

        expect(JSON.stringify(scene)).not.toMatch(/Vampire|Knight|illusion/);
        expect(scene.initiativeOrder).toEqual(get(plain, U3).initiativeOrder);
        expect(get(swapped, asDm).map).toEqual(swapped.map);
    });

    it('GET: a player of both heroes is deceived by neither', () => {
        const both = {
            ...swapped,
            ps: [zehir, creature('h2', 'u1', 2, { name: 'Godric' }), orc],
        };

        expect(
            get(both, U1).initiativeOrder.map((p) => p.basicInfo.name)
        ).toEqual(['Zehir', 'Godric', 'Orc']);
    });

    it('the log read back names him as his viewer sees him', () => {
        const read = (userId: string) =>
            JSON.stringify(
                redactLogForPlayers(
                    [hit(12)],
                    redactionCtxOf(
                        {
                            map: swapped.map,
                            rules: DEFAULT_RULES,
                            dmUserIds: [DM],
                        },
                        party,
                        userId
                    )
                ).entries
            );

        expect(read('u1')).not.toMatch(/Godric/);
        expect(read('u1')).toContain('Vampire strikes Zehir, and Vampire laughs');
        expect(read('u3')).toContain('Godric Bold strikes Zehir');
    });

    it('a step of the disguised hero costs nobody a refetch, and the frame names nobody', () => {
        const { frame, answer, merged, fresh, dm } = mutate(
            swapped,
            replace(creature('h2', 'u2', 4, godric.basicInfo)),
            [hit(20)]
        );

        expect(JSON.stringify(frame)).not.toMatch(SECRET);
        expect(personalOf(frame)).toEqual([]);

        for (const [view, name] of [
            [U1, 'Vampire'],
            [U2, 'Godric Bold'],
            [U3, 'Godric Bold'],
        ] as const) {
            const cached = merged(view, frame);

            expect(cached).toHaveProperty(
                'initiativeOrder',
                fresh(view).initiativeOrder
            );
            expect(cached).toHaveProperty('battleLog.0.actorName', name);
            expect(JSON.stringify(cached)).not.toContain('{#');
            expect(merged(view, answer(view.userId))).toHaveProperty(
                'initiativeOrder',
                fresh(view).initiativeOrder
            );
        }

        expect(JSON.stringify(answer('u1'))).not.toMatch(/Godric/);
        expect(JSON.stringify(dm)).toContain('Godric');
    });

    it('a frame without names is no longer than one with them', () => {
        const step = (map: BattleMapConfig) =>
            JSON.stringify(
                mutate(
                    { map, ps: party },
                    { map, ps: [zehir, hurt(godric, 12), cora, orc] },
                    [hit(12)]
                ).delta
            ).length;

        const { frame } = mutate(swapped, replace(hurt(godric, 12)), [hit(12)]);

        expect(JSON.stringify(frame).length).toBeLessThanOrEqual(
            step(swapped.map) + 60
        );
    });

    it.each([
        ['is told by the frame', 1, []],
        ['a refetch for the deceived player alone', 30, ['u1']],
    ])('a wound of the disguised hero: %s', (_, hp, personal) => {
        const sturdy = {
            ...godric,
            combatStats: { ...godric.combatStats, currentHp: 40, maxHp: 40 },
        };

        const { frame, answer, merged, fresh } = mutate(
            replace(sturdy),
            replace(hurt(sturdy, hp)),
            [hit(hp)]
        );

        expect(personalOf(frame)).toEqual(personal);
        expect(JSON.stringify(frame)).not.toMatch(SECRET);

        for (const view of [U1, U2, U3].filter(
            ({ userId }) => !personalOf(frame).includes(userId)
        ))
            expect(merged(view, frame)).toHaveProperty(
                'initiativeOrder',
                fresh(view).initiativeOrder
            );

        expect(merged(U1, answer('u1'))).toHaveProperty(
            'initiativeOrder',
            fresh(U1).initiativeOrder
        );
    });

    it('an effect of his on somebody else carries the name each player knows', () => {
        const { frame, answer, merged, fresh } = mutate(
            swapped,
            replace(blessed)
        );

        expect(JSON.stringify(frame)).not.toMatch(SECRET);
        expect(personalOf(frame)).toEqual([]);

        for (const view of [U1, U2, U3])
            for (const sent of [frame, answer(view.userId)])
                expect(merged(view, sent)).toHaveProperty(
                    'initiativeOrder',
                    fresh(view).initiativeOrder
                );
    });

    it.each([
        ['begins', { ...plain, ps: replace(blessed).ps }, replace(blessed)],
        ['ends', replace(blessed), { ...plain, ps: replace(blessed).ps }],
    ])('it %s: both deceived players get their view, nobody else hears of it', (_, before, after) => {
        const { frame, answer, merged, fresh } = mutate(before, after);

        expect(personalOf(frame).toSorted()).toEqual(['u1', 'u2']);
        expect(JSON.stringify(frame)).not.toMatch(SECRET);
        expect(merged(U3, frame)).toHaveProperty(
            'initiativeOrder',
            fresh(U3).initiativeOrder
        );

        for (const view of [U1, U2])
            expect(merged(view, answer(view.userId))).toHaveProperty(
                'initiativeOrder',
                fresh(view).initiativeOrder
            );
    });

    it('a whole statblock of the disguised hero never goes to the channel', () => {
        const { frame, dm } = mutate(swapped, replace(hurt(godric, 12)), [], ['h2']);

        expect(frame).toMatchObject({ refetch: true });
        expect(JSON.stringify(dm)).toContain('Godric');
    });
});

describe('what the client mask would hide', () => {
    const map = mapOf({
        illusionSwap,
        exit: { x: 9, y: 7 },
        teleports: [
            [
                { x: 4, y: 2 },
                { x: 9, y: 0 },
            ],
        ],
    });

    it.each(['u1', 'u2', 'u3', 'nobody'])(
        "GET: is not in the answer of %s",
        (userId) => {
            const { map: sent, initiativeOrder } = get({ map, ps: party }, { userId });

            const view =
                sent &&
                deriveMazeView({
                    map: sent,
                    participants: initiativeOrder,
                    userId,
                    isDM: false,
                });

            expect(view?.disguiseOf).toBeUndefined();
            expect(sent?.maze).not.toHaveProperty('illusionSwap');
            expect(sent?.maze).toMatchObject({
                exit: null,
                teleports: [],
                runes: [{ x: 4, y: 2 }],
            });
        }
    );

    it.each(['op', 'reshuffle'] as const)(
        'a line of the DM about the maze (%s) is for the DM alone',
        (kind) => {
            expect(
                mazeOpEvent(1, MAZE_TEXTS.ops.illusionOff, kind)
            ).toHaveProperty('details.dmOnly', true);
        }
    );
});
