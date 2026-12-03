import { describe, expect, it } from 'vitest';

import { resolved } from '@/lib/utils/abilities/__tests__/fixtures';
import {
    CLAWS,
    placed,
    testMap,
} from '@/lib/utils/battle/__tests__/fixtures/placed';
import { rollModeReasons } from '@/lib/utils/battle/attack/bonus';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { applyCondition5e } from '@/systems/d20/rules/conditions/apply';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle-grid';

const passive = (effect: object) =>
    resolved({
        trigger: { event: 'passive' },
        effects: [effect as never],
    });

const sense = (sense: string, range = 60) =>
    passive({ kind: 'flag', flag: 'sense', sense, range });

const torch = passive({ kind: 'emitLight', bright: 10, dim: 10 });

const revealed = passive({ kind: 'flag', flag: 'revealed' });

const zoneDark = (...keys: string[]): BattleMapConfig =>
    testMap(10, 10, {
        terrain: Object.fromEntries(
            keys.map((k) => [
                k,
                { kind: 'hazard' as const, light: 'darkness' as const },
            ])
        ),
    });

const ambientDark = () => testMap(10, 10, { ambientLight: 'darkness' });

const reasons = (ps: BattleParticipant[], map: BattleMapConfig) =>
    rollModeReasons(ps[0], CLAWS, ps, {
        rules: DEFAULT_RULES,
        targetId: ps[1].basicInfo.id,
        map,
    });

const pair = (attacker = [] as ReturnType<typeof sense>[]) => [
    placed('a', { at: { x: 0, y: 0 }, abilities: attacker }),
    placed('t', { at: { x: 1, y: 0 } }),
];

const makeInvisible = (ps: BattleParticipant[], id: string) =>
    applyCondition5e(ps, id, {
        key: 'invisible',
        rounds: 5,
        source: { participantId: id, name: id },
        sourceName: id,
        timedKey: 'invisible',
        round: 1,
        rules: DEFAULT_RULES,
    }).participants;

describe('light-aware sight', () => {
    it('magical darkness: attacker without blindsight is blinded, darkvision does not help', () => {
        expect(reasons(pair(), zoneDark('0:0')).disadvantage).toHaveLength(1);
        expect(
            reasons(pair([sense('darkvision')]), zoneDark('0:0')).disadvantage
        ).toHaveLength(1);
        expect(
            reasons(pair([sense('truesight')]), zoneDark('0:0')).disadvantage
        ).toEqual([]);
    });

    it('non-magical ambient darkness: darkvision in range removes the penalty', () => {
        expect(reasons(pair(), ambientDark()).disadvantage).toHaveLength(1);
        expect(
            reasons(pair([sense('darkvision')]), ambientDark()).disadvantage
        ).toEqual([]);
        expect(
            reasons(pair([sense('darkvision', 0)]), ambientDark()).disadvantage
        ).toHaveLength(1);
    });

    it('target in darkness without senses grants advantage', () => {
        expect(reasons(pair(), zoneDark('1:0')).advantage).toHaveLength(1);
    });

    it('an ally emitter lights the cells in ambient darkness but not in magical darkness', () => {
        const ps = [
            placed('a', { at: { x: 0, y: 0 } }),
            placed('t', { at: { x: 1, y: 0 } }),
            placed('ally', { at: { x: 0, y: 1 }, abilities: [torch] }),
        ];

        expect(reasons(ps, ambientDark())).toEqual({
            advantage: [],
            disadvantage: [],
        });
        expect(reasons(ps, zoneDark('0:0')).disadvantage).toHaveLength(1);
    });

    it('dim light changes nothing', () => {
        const map = testMap(10, 10, { ambientLight: 'dim' });

        expect(reasons(pair(), map)).toEqual({
            advantage: [],
            disadvantage: [],
        });
    });

    it('no light data keeps attacks unchanged', () => {
        expect(reasons(pair(), testMap())).toEqual({
            advantage: [],
            disadvantage: [],
        });
    });

    it('seeInvisible cancels invisible advantage but not darkness', () => {
        const ps = makeInvisible(pair(), 'a');

        expect(reasons(ps, testMap()).advantage).toHaveLength(1);

        const seeing = [
            placed('a', { at: { x: 0, y: 0 } }),
            placed('t', { at: { x: 1, y: 0 }, abilities: [sense('seeInvisible')] }),
        ];

        expect(reasons(makeInvisible(seeing, 'a'), testMap()).advantage).toEqual(
            []
        );
        expect(
            reasons(
                makeInvisible(seeing, 'a'),
                zoneDark('1:0')
            ).advantage
        ).toHaveLength(1);
    });

    it('revealed cancels the benefits of invisible', () => {
        const attackerRevealed = [
            placed('a', { at: { x: 0, y: 0 }, abilities: [revealed] }),
            placed('t', { at: { x: 1, y: 0 } }),
        ];

        expect(
            reasons(makeInvisible(attackerRevealed, 'a'), testMap()).advantage
        ).toEqual([]);

        const targetRevealed = [
            placed('a', { at: { x: 0, y: 0 } }),
            placed('t', { at: { x: 1, y: 0 }, abilities: [revealed] }),
        ];

        expect(
            reasons(makeInvisible(targetRevealed, 't'), testMap()).disadvantage
        ).toEqual([]);
        expect(
            reasons(makeInvisible(pair(), 't'), testMap()).disadvantage
        ).toHaveLength(1);
    });
});

describe('darkness reads the seen creature cells', () => {
    const lit = (at: { x: number; y: number }) =>
        placed('lit', {
            at,
            abilities: [passive({ kind: 'emitLight', bright: 5, dim: 0 })],
        });

    it('a lit attacker without darkvision has disadvantage against a target in the dark', () => {
        const ps = [lit({ x: 0, y: 0 }), placed('t', { at: { x: 3, y: 0 } })];

        expect(reasons(ps, ambientDark()).disadvantage).toHaveLength(1);
    });

    it('an attacker in the dark has no darkness disadvantage against a lit target', () => {
        const ps = [placed('a', { at: { x: 0, y: 0 } }), lit({ x: 3, y: 0 })];

        expect(reasons(ps, ambientDark()).disadvantage).toEqual([]);
    });
});
