import { describe, expect, it } from 'vitest';

import { rollEffectEnds, rollSaveEnds } from '../save-ends';

import { ParticipantSide } from '@/lib/constants/battle';
import {
    makeEffect,
    makeParticipant,
} from '@/lib/utils/abilities/__tests__/fixtures';
import type { SaveTally } from '@/lib/utils/abilities/schema';
import { grantPassive } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { ActiveEffect, BattleParticipant } from '@/types/battle';

const WIN = () => 0.99;

const LOSE = () => 0;

const tally = (over: Partial<SaveTally> = {}): SaveTally => ({
    successes: 3,
    failures: 3,
    onFail: [{ condition: 'petrified' }],
    ...over,
});

const restrained = (t?: SaveTally, saveTally?: ActiveEffect['saveTally']) =>
    makeEffect('hold', {
        type: 'condition',
        effects: [{ type: 'restrained', value: 1 }],
        saveEnds: { ability: 'constitution', dc: 10, ...(t && { tally: t }) },
        ...(saveTally && { saveTally }),
        source: { participantId: 'src', name: 'src' },
    });

const carrier = (e: ActiveEffect, immune = false): BattleParticipant => {
    const p = makeParticipant({ id: 'v', side: ParticipantSide.ENEMY });

    const withEffect = {
        ...p,
        battleData: { ...p.battleData, activeEffects: [e] },
    };

    return immune
        ? grantPassive(withEffect, [
              { kind: 'flag', flag: 'conditionImmunity', conditions: ['petrified'] },
          ])
        : withEffect;
};

const ends = (p: BattleParticipant, rng: () => number, round = 3) =>
    rollSaveEnds(p, [p], DEFAULT_RULES, rng, round);

const effects = (p: BattleParticipant) => p.battleData.activeEffects;

describe('save tally', () => {
    it('one success keeps the effect and records progress', () => {
        const r = ends(carrier(restrained(tally())), WIN);

        expect(effects(r.participant).map((e) => e.id)).toEqual(['hold']);
        expect(effects(r.participant)[0].saveTally).toEqual({ s: 1, f: 0 });
        expect(r.messages.length).toBeGreaterThan(0);
    });

    it('enough successes free the carrier without onFail', () => {
        const r = ends(
            carrier(restrained(tally(), { s: 2, f: 0 })),
            WIN
        );

        expect(effects(r.participant)).toEqual([]);
    });

    it('enough failures apply onFail as a permanent sourced condition', () => {
        const r = ends(carrier(restrained(tally(), { s: 0, f: 2 })), LOSE);

        const left = effects(r.participant);

        expect(left.some((e) => e.id === 'hold')).toBe(false);

        const stone = left.find((e) =>
            e.effects.some((x) => x.type === 'petrified')
        );

        expect(stone?.permanent).toBe(true);
        expect(stone?.source?.participantId).toBe('src');
    });

    it('onFail inherits concentrationOf from the failed effect', () => {
        const held = restrained(tally(), { s: 0, f: 2 });

        const tagged = { ...held, concentrationOf: { casterId: 'src', castId: 'c1' } };

        const r = ends(carrier(tagged), LOSE);

        const stone = effects(r.participant).find((e) =>
            e.effects.some((x) => x.type === 'petrified')
        );

        expect(stone?.concentrationOf).toEqual({ casterId: 'src', castId: 'c1' });
    });

    it('onFail with rounds is timed', () => {
        const t = tally({ onFail: [{ condition: 'petrified', rounds: 10 }] });

        const r = ends(carrier(restrained(t, { s: 0, f: 2 })), LOSE);

        const stone = effects(r.participant).find((e) =>
            e.effects.some((x) => x.type === 'petrified')
        );

        expect(stone?.permanent).toBeFalsy();
        expect(stone?.duration).toBe(10);
    });

    it('onFail leaveMap banishes the carrier permanently and keeps its source', () => {
        const t = tally({ successes: 1, failures: 1, onFail: [{ leaveMap: 'banish' }] });

        const r = ends(carrier(restrained(t)), LOSE);

        const left = effects(r.participant);

        expect(left.some((e) => e.id === 'hold')).toBe(false);

        const away = left.find((e) => e.offMap?.mode === 'banish');

        expect(away?.permanent).toBe(true);
        expect(away?.source?.participantId).toBe('src');
        expect(r.messages.length).toBeGreaterThan(0);
    });

    it('onFail leaveMap with rounds is timed', () => {
        const t = tally({ failures: 1, onFail: [{ leaveMap: 'banish', rounds: 5 }] });

        const r = ends(carrier(restrained(t)), LOSE);

        const away = effects(r.participant).find((e) => e.offMap?.mode === 'banish');

        expect(away?.permanent).toBeFalsy();
        expect(away?.duration).toBe(5);
    });

    it('a success frees the carrier without banishing', () => {
        const t = tally({ successes: 1, failures: 1, onFail: [{ leaveMap: 'banish' }] });

        const r = ends(carrier(restrained(t)), WIN);

        expect(effects(r.participant)).toEqual([]);
    });

    it('mixed results advance both counters', () => {
        const r = ends(carrier(restrained(tally(), { s: 1, f: 1 })), WIN);

        expect(effects(r.participant)[0].saveTally).toEqual({ s: 2, f: 1 });
    });

    it('without a tally one success frees as before', () => {
        const r = ends(carrier(restrained()), WIN);

        expect(effects(r.participant)).toEqual([]);
    });

    it('repeat saves and end-of-turn saves share one counter, onFail once', () => {
        const t = tally({ failures: 3 });

        let p = carrier(restrained(t));

        for (let i = 0; i < 2; i++)
            p = rollEffectEnds(p, 'hold', [p], DEFAULT_RULES, LOSE, 3)
                .participant;

        const r = ends(p, LOSE);

        const stones = effects(r.participant).filter((e) =>
            e.effects.some((x) => x.type === 'petrified')
        );

        expect(stones).toHaveLength(1);
        expect(effects(r.participant).some((e) => e.id === 'hold')).toBe(false);
    });

    it('a petrification-immune carrier is freed without the condition', () => {
        const r = ends(
            carrier(restrained(tally(), { s: 0, f: 2 }), true),
            LOSE
        );

        expect(effects(r.participant)).toEqual([]);
    });
});
