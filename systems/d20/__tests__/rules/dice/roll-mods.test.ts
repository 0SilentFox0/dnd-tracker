import { describe, expect, it } from 'vitest';

import { ParticipantSide } from '@/lib/constants/battle';
import {
    makeParticipant,
    resolved,
    seq,
} from '@/lib/utils/abilities/__tests__/fixtures';
import { recordUse } from '@/lib/utils/abilities/engine/core/run/usage';
import { mazeMap } from '@/lib/utils/battle/modes/maze/__tests__/fixtures';
import type { Ruleset } from '@/lib/utils/rules';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import {
    applyD20RollMods,
    type RollModEntry,
    type RollModRoll,
    rollModsFor,
} from '@/systems/_shared/rules/d20roll/roll-mods';
import { applyDamageRollMods } from '@/systems/d20/rules/dice/damage-roll-mods';
import type { BattleParticipant } from '@/types/battle';

const rules = { ...DEFAULT_RULES, system: { key: 'd20' } } as Ruleset;

const mod = (effect: object, over: Partial<RollModEntry> = {}) =>
    ({
        effect: { kind: 'rollModifier', ...effect },
        ownerId: 'o',
        ownerName: 'Owner',
        ownerSide: ParticipantSide.ALLY,
        label: 'Ab',
        ...over,
    }) as RollModEntry;

const entryWithLimit = (effect: object, key = 'k1') =>
    mod(effect, { ability: { key, limits: { perTurn: 1 } } });

const countingRng = (...values: number[]) => {
    const next = seq(...values);

    const fn = Object.assign(() => (fn.calls++, next()), { calls: 0 });

    return fn;
};

const holder = makeParticipant({ id: 'h', side: ParticipantSide.ALLY });

describe('applyDamageRollMods', () => {
    it('floor raises low dice (GWF)', () => {
        const r = applyDamageRollMods({
            rolls: [1, 2, 6],
            slots: [6, 6, 6],
            mods: [mod({ roll: 'damage', mode: 'floor', min: 3 })],
            rng: () => 0,
        });

        expect(r.rolls).toEqual([3, 3, 6]);
        expect(r.uses).toEqual([]);
        expect(r.rerolled).toBe(false);
    });

    it('limited floor records a use only when something changed', () => {
        const m = entryWithLimit({ roll: 'damage', mode: 'floor', min: 3 });

        const noop = applyDamageRollMods({
            rolls: [4],
            slots: [6],
            mods: [m],
            rng: () => 0,
        });

        expect(noop.uses).toEqual([]);

        const hit = applyDamageRollMods({
            rolls: [1],
            slots: [6],
            mods: [m],
            rng: () => 0,
        });

        expect(hit.uses).toEqual([{ ownerId: 'o', abilityKey: 'k1' }]);
    });

    it('keepHigher takes the better second set and spends the use', () => {
        const m = entryWithLimit({ roll: 'damage', mode: 'keepHigher' });

        const better = applyDamageRollMods({
            rolls: [1, 1],
            slots: [6, 6],
            mods: [m],
            rng: seq(0.99, 0.99),
        });

        expect(better.rolls).toEqual([6, 6]);
        expect(better.uses).toHaveLength(1);
        expect(better.rerolled).toBe(true);

        const worse = applyDamageRollMods({
            rolls: [6, 6],
            slots: [6, 6],
            mods: [m],
            rng: seq(0, 0),
        });

        expect(worse.rolls).toEqual([6, 6]);
        expect(worse.uses).toHaveLength(0);
    });

    it('reroll below rerolls matching dice once', () => {
        const r = applyDamageRollMods({
            rolls: [1, 5],
            slots: [6, 6],
            mods: [mod({ roll: 'damage', mode: 'reroll', below: 2 })],
            rng: seq(0.5),
        });

        expect(r.rolls).toEqual([4, 5]);
        expect(r.rerolled).toBe(true);
    });

    it('no mods: unchanged and rng untouched', () => {
        const rng = countingRng(0.1);

        const r = applyDamageRollMods({
            rolls: [2, 3],
            slots: [6, 6],
            mods: [],
            rng,
        });

        expect(r).toEqual({ rolls: [2, 3], rerolled: false, uses: [], lines: [] });
        expect(rng.calls).toBe(0);
    });
});

describe('applyD20RollMods', () => {
    const base = {
        roll: 'attack' as const,
        needed: 15,
        locked: false,
        holder,
    };

    const peerless = entryWithLimit({
        roll: 'attack',
        mode: 'missToHit',
        maxMiss: 4,
    });

    it.each([
        [11, true, 1],
        [10, false, 0],
        [16, true, 0],
    ])('Peerless: total %i', (total, success, used) => {
        const r = applyD20RollMods({
            ...base,
            natural: 8,
            total,
            mods: [peerless],
            rng: () => 0,
        });

        expect(r.success).toBe(success);
        expect(r.uses).toHaveLength(used);
    });

    it('Peerless ignores a locked roll', () => {
        const r = applyD20RollMods({
            ...base,
            natural: 1,
            total: 12,
            locked: true,
            mods: [peerless],
            rng: () => 0,
        });

        expect(r.success).toBe(false);
        expect(r.uses).toHaveLength(0);
    });

    const fate = (side: ParticipantSide) =>
        entryWithLimit(
            { roll: 'd20', mode: 'addDice', dice: '2d4' },
            'fate'
        ) && {
            ...entryWithLimit(
                { roll: 'd20', mode: 'addDice', dice: '2d4' },
                'fate'
            ),
            ownerSide: side,
        };

    it('ally failed save by 2: bonus flips it', () => {
        const r = applyD20RollMods({
            ...base,
            roll: 'save',
            needed: 12,
            natural: 8,
            total: 10,
            mods: [fate(ParticipantSide.ALLY)],
            rng: seq(0.5, 0.5),
        });

        expect(r.success).toBe(true);
        expect(r.total).toBe(16);
        expect(r.uses).toHaveLength(1);
    });

    it('ally failed by 9: no roll at all', () => {
        const rng = countingRng(0.5);

        const r = applyD20RollMods({
            ...base,
            roll: 'save',
            needed: 18,
            natural: 3,
            total: 9,
            mods: [fate(ParticipantSide.ALLY)],
            rng,
        });

        expect(r.success).toBe(false);
        expect(rng.calls).toBe(0);
        expect(r.uses).toHaveLength(0);
    });

    it('enemy succeeded by 3: penalty flips it', () => {
        const r = applyD20RollMods({
            ...base,
            roll: 'save',
            needed: 12,
            natural: 12,
            total: 15,
            mods: [fate(ParticipantSide.ENEMY)],
            rng: seq(0.99, 0.99),
        });

        expect(r.success).toBe(false);
        expect(r.total).toBe(7);
        expect(r.uses).toHaveLength(1);
    });

    it('enemy succeeded by 9: nothing', () => {
        const rng = countingRng(0.5);

        const r = applyD20RollMods({
            ...base,
            roll: 'save',
            needed: 6,
            natural: 15,
            total: 15,
            mods: [fate(ParticipantSide.ENEMY)],
            rng,
        });

        expect(r.success).toBe(true);
        expect(rng.calls).toBe(0);
    });

    it('save reroll replaces the natural roll on failure', () => {
        const r = applyD20RollMods({
            ...base,
            roll: 'save',
            needed: 12,
            natural: 4,
            total: 6,
            mods: [mod({ roll: 'save', mode: 'reroll' })],
            rng: seq(0.95),
        });

        expect(r.natural).toBe(20);
        expect(r.total).toBe(22);
        expect(r.success).toBe(true);
    });

    it('no mods: identical result, rng untouched', () => {
        const rng = countingRng(0.5);

        const r = applyD20RollMods({
            ...base,
            natural: 8,
            total: 11,
            mods: [],
            rng,
        });

        expect(r).toEqual({
            natural: 8,
            total: 11,
            success: false,
            forced: false,
            uses: [],
            lines: [],
        });
        expect(rng.calls).toBe(0);
    });
});

describe('rollModsFor', () => {
    const ability = (
        effects: object[],
        limits?: object,
        key = 'a'
    ) =>
        resolved({
            id: key,
            trigger: { event: 'passive' },
            effects: effects.map((e) => ({ kind: 'rollModifier', ...e })),
            ...(limits && { limits }),
        } as never);

    const at = (p: BattleParticipant, x: number): BattleParticipant => ({
        ...p,
        battleData: { ...p.battleData, position: { x, y: 5 } },
    });

    const scope = (
        participants: BattleParticipant[],
        roll: RollModRoll = 'save',
        over: object = {}
    ) => ({
        participants,
        holderId: 'ally',
        roll,
        round: 1,
        rules,
        ...over,
    });

    const fateAbility = ability(
        [
            { roll: 'd20', mode: 'addDice', dice: '2d4', target: 'allAllies', rangeFeet: 60 },
        ],
        { perTurn: 1 }
    );

    const owner = (x = 1) =>
        at(
            makeParticipant({ id: 'owner', abilities: [fateAbility] }),
            x
        );

    const ally = (x: number) =>
        at(makeParticipant({ id: 'ally', side: ParticipantSide.ALLY }), x);

    it('d20 matches save but not damage', () => {
        const ps = [owner(), ally(3)];

        expect(rollModsFor(scope(ps))).toHaveLength(1);
        expect(rollModsFor(scope(ps, 'damage'))).toHaveLength(0);
    });

    it('drops allies beyond rangeFeet on a map, keeps them without one', () => {
        const map = mazeMap({ exit: { x: 29, y: 9 } }, 30);

        const far = [owner(1), ally(15)];

        expect(rollModsFor(scope(far, 'save', { map }))).toHaveLength(0);
        expect(rollModsFor(scope(far))).toHaveLength(1);
        expect(
            rollModsFor(scope([owner(1), ally(5)], 'save', { map }))
        ).toHaveLength(1);
    });

    it('drops a spent limit, and limited entries without a round', () => {
        const spent = recordUse(owner(), fateAbility.key, 1);

        expect(rollModsFor(scope([spent, ally(3)]))).toHaveLength(0);
        expect(
            rollModsFor(scope([owner(), ally(3)], 'save', { round: undefined }))
        ).toHaveLength(0);
    });

    it('an unlimited floor survives a missing round', () => {
        const gwf = ability([{ roll: 'damage', mode: 'floor', min: 3 }]);

        const a = makeParticipant({ id: 'ally', abilities: [gwf] });

        const r = rollModsFor(scope([a], 'damage', { round: undefined }));

        expect(r).toHaveLength(1);
        expect(r[0].ownerId).toBe('ally');
    });
});
