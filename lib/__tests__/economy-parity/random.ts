// A seeded battle of one system: every third step sends the last request again, its cost already paid
import { stubEntropy } from '../helpers/battle-entropy';
import type { Counts } from './coverage';
import { CLOCK, Table } from './harness';
import {
    type KnownSpell,
    type Move,
    next,
    type Play,
    settle,
    type Thunk,
} from './moves';

import { mulberry32, type Rng } from '@/lib/utils/common/rng';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle/grid';

const STEPS = 36;

export interface SystemSetup {
    name: string;
    seeds: number;
    spells(): readonly KnownSpell[];
    die: number;
    rules: () => Ruleset;
    /** Fighters of one battle, everything random drawn from `decide` */
    fighters(decide: Rng): Promise<BattleParticipant[]>;
    moves: [Move, number][];
    /** States content would set up, restored before a step needs them */
    prepare?(play: Play): void;
    store(): void;
}

const FIELD: BattleMapConfig = {
    cols: 10,
    rows: 8,
    background: null,
    opacity: 0.3,
};

const SPOTS = [
    [3, 3],
    [3, 5],
    [4, 3],
    [4, 4],
    [5, 5],
];

/** A movable zone and a movable eye for every fighter, so that moving them is tried */
function mapOf(fighters: BattleParticipant[]): BattleMapConfig {
    const by = (i: number) => (i % 2 ? 'bonusAction' : 'action');

    return {
        ...FIELD,
        spellZones: Object.fromEntries(
            fighters.map((p, i) => [
                `zone-${p.basicInfo.id}`,
                {
                    casterId: p.basicInfo.id,
                    spellId: 'zone',
                    spellName: 'Zone',
                    side: 'enemies' as const,
                    centre: { x: i, y: 0 },
                    offsets: [{ x: 0, y: 0 }],
                    triggers: {},
                    sustainable: true,
                    move: { feet: 30, by: by(i) as 'action' },
                },
            ])
        ),
        sensors: Object.fromEntries(
            fighters.map((p, i) => [
                `eye-${p.basicInfo.id}`,
                {
                    casterId: p.basicInfo.id,
                    spellId: 'eye',
                    spellName: 'Eye',
                    kind: 'sight' as const,
                    anchor: { cell: { x: i, y: 7 } },
                    radius: 3,
                    untilRound: 99,
                    eye: true as const,
                    move: { feet: 30, by: by(i + 1) as 'action' },
                },
            ])
        ),
    };
}

function weighted(moves: [Move, number][], decide: Rng): Move {
    let roll = decide() * moves.reduce((sum, [, w]) => sum + w, 0);

    for (const [move, weight] of moves) {
        roll -= weight;

        if (roll < 0) return move;
    }

    return moves[0][0];
}

async function run(setup: SystemSetup, play: Play) {
    const { table, decide } = play;

    let last: Thunk | null = null;

    for (let n = 0; table.steps.length < STEPS && n < STEPS * 2; n++) {
        if (table.ctx.scene.status !== 'active') break;

        setup.prepare?.(play);

        if (n % 3 === 2 && last) await last();
        else if (decide() < 0.17) {
            await next(play, table.current)!();
            last = null;
        } else {
            const thunk = weighted(setup.moves, decide)(play, table.current);

            if (!thunk) continue;

            await thunk();
            last = thunk;
        }

        await settle(play);
    }
}

export async function playBattle(
    setup: SystemSetup,
    seed: number,
    counts: Counts,
    keepState = false
) {
    const base = mulberry32(seed);

    let draws = 0;

    const rng: Rng = () => {
        draws++;

        return base();
    };

    const decide = mulberry32(seed ^ 0x5f5f5f);

    const restore = stubEntropy(rng, CLOCK);

    try {
        setup.store();

        const participants = (await setup.fighters(decide)).map((p, i) => ({
            ...p,
            battleData: {
                ...p.battleData,
                position: { x: SPOTS[i][0], y: SPOTS[i][1] },
            },
        }));

        const table = new Table({
            participants,
            rules: setup.rules(),
            map: mapOf(participants),
            rng,
            drawn: () => draws,
            counts,
            keepState,
        });

        await table.start();

        const play = {
            table,
            decide,
            spells: setup.spells(),
            die: setup.die,
        };

        await settle(play);
        await run(setup, play);

        return table.steps;
    } finally {
        restore();
    }
}
