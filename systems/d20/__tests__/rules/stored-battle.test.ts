import { describe, expect, it } from 'vitest';

import '@/lib/utils/rules/systems/registry';
import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import { diffParticipants } from '@/lib/utils/battle/store/diff-participants';
import { buildSnapshotState } from '@/lib/utils/battle/store/snapshot-state';
import {
    joinParticipant,
    splitParticipant,
} from '@/lib/utils/battle/store/split-participant';
import type {
    BattleSceneState,
    StoredParticipant,
} from '@/lib/utils/battle/store/types';
import { resetTurnState } from '@/lib/utils/battle/turn/turn-state';
import { parseRules } from '@/lib/utils/rules/schema';
import {
    markSwapUsed,
    swapUsed,
} from '@/systems/d20/rules/initiative/swap-state';
import { deathSavesOf, withDeathSaves } from '@/systems/deathsaves/rules/state';
import { INSPIRATION } from '@/systems/inspiration/rules/ext-codec';
import { LAIR, lairStateOf } from '@/systems/lair/rules/state';
import { moraleCapOf } from '@/systems/morale/rules/cap';
import { MORALE } from '@/systems/morale/rules/participant-ext';
import { OFFHAND } from '@/systems/offhand/rules/ext-codec';
import {
    RETALIATION,
    retaliationsUsedOf,
} from '@/systems/retaliation/rules/state';
import type { BattleParticipant } from '@/types/battle';

const HOMM = parseRules({ system: { key: 'homm' } });

const SAVES = { successes: 1, failures: 2, stable: false };

const LAIR_STATE = {
    active: true,
    usedRound: 1,
    lastKey: 'k',
    baseResistances: 2,
};

const place = { orderIndex: 0, isPending: false };

const scene: BattleSceneState = {
    id: 'b1',
    campaignId: 'c1',
    status: 'active',
    round: 2,
    turnIndex: 0,
    version: 1,
    eventSeq: 1,
    pendingChoice: null,
    startedAt: null,
    completedAt: null,
};

const withSlot = (system: {
    key: string;
    data: unknown;
}): BattleParticipant => {
    const p = createMockParticipant();

    return { ...p, battleData: { ...p.battleData, system } };
};

/** A row of a battle that began before `ext`: some modules still flat, some already moved */
const storedMixed = (): StoredParticipant => {
    const row = splitParticipant(createMockParticipant(), place);

    return {
        ...row,
        state: {
            ...row.state,
            system: {
                key: 'd20',
                data: {
                    deathSaves: SAVES,
                    inspiration: true,
                    attackedWithLight: true,
                    ext: {
                        retaliation: { used: 1 },
                        lair: LAIR_STATE,
                        morale: { cap: 2 },
                        initiativeSwap: { used: true },
                    },
                },
            },
        },
    };
};

const read = (p: BattleParticipant) => ({
    saves: deathSavesOf(p),
    inspiration: INSPIRATION.of(p)?.available,
    light: OFFHAND.of(p)?.attackedWithLight,
    retaliations: retaliationsUsedOf(p),
    lair: lairStateOf(p),
    cap: moraleCapOf(p),
    swap: swapUsed(p),
});

const STARTED = {
    saves: SAVES,
    inspiration: true,
    light: true,
    retaliations: 1,
    lair: LAIR_STATE,
    cap: 2,
    swap: true,
};

describe('a stored battle with flat fields beside ext', () => {
    it('every module reads its own state', () => {
        expect(read(joinParticipant(storedMixed(), 'b1'))).toEqual(STARTED);
    });

    it('survives a turn, and the rollback of that turn reads the old row', () => {
        const row = storedMixed();

        const p = joinParticipant(row, 'b1');

        const played = {
            ...p,
            battleData: resetTurnState(p, { rules: HOMM }),
        };

        const next = splitParticipant(played, place);

        expect(read(joinParticipant(next, 'b1'))).toEqual({
            ...STARTED,
            light: undefined,
            retaliations: 0,
        });

        const { participants } = buildSnapshotState(
            scene,
            [row],
            diffParticipants([row], [next])
        );

        const restored = { ...next, ...participants[0] };

        expect(restored.state).toEqual(row.state);
        expect(read(joinParticipant(restored, 'b1'))).toEqual(STARTED);
    });
});

describe('module writes', () => {
    const writes: Array<
        [string, (p: BattleParticipant) => BattleParticipant, unknown]
    > = [
        ['deathsaves', (p) => withDeathSaves(p, SAVES), SAVES],
        [
            'inspiration',
            (p) => INSPIRATION.with(p, { available: true }),
            { available: true },
        ],
        [
            'offhand',
            (p) => OFFHAND.with(p, { attackedWithLight: true }),
            { attackedWithLight: true },
        ],
        ['lair', (p) => LAIR.with(p, LAIR_STATE), LAIR_STATE],
        ['morale', (p) => MORALE.with(p, { cap: 2 }), { cap: 2 }],
        ['retaliation', (p) => RETALIATION.with(p, { used: 1 }), { used: 1 }],
        ['initiativeSwap', markSwapUsed, { used: true }],
    ];

    it.each(writes)(
        '%s creates the slot when there is none',
        (key, write, value) => {
            expect(write(createMockParticipant()).battleData.system).toEqual({
                key: 'd20',
                data: { ext: { [key]: value } },
            });
        }
    );

    it.each(writes)(
        '%s leaves the slot of another base alone',
        (_key, write) => {
            const foreign = { key: 'wfrp', data: { sin: 1 } };

            expect(write(withSlot(foreign)).battleData.system).toBe(foreign);
        }
    );
});
