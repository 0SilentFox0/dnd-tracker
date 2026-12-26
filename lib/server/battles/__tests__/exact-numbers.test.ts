import { describe, expect, it } from 'vitest';

import {
    ally,
    change,
    DM_IDS,
    foeAt,
    loadedOf,
    type State,
} from './support/unseen-world';

import { memoryPipeline } from '@/lib/__tests__/helpers/pipeline-memory';
import { patchParticipantMutation } from '@/lib/server/battles/mutations/participants/patch-participant-mutation';
import { readBattleScene } from '@/lib/server/battles/read/battle';
import type { BattleScene, ClientBattleDelta } from '@/types/api';


const HERO = ally('hero', { x: 1, y: 1 }, 'u1');

const FOE = foeAt({ x: 3, y: 1 });

const PARAMS = { id: 'c1', battleId: 'b1' };

const before: State = { map: null, ps: [HERO, FOE] };

const setHp = (id: string, currentHp: number) =>
    change(before, {}, {
        mutate: (ctx) => patchParticipantMutation(ctx, id, { currentHp }),
    });

const lineOf = (delta: ClientBattleDelta | undefined) =>
    delta?.log?.flatMap((e) => e.log ?? []);

const exact = (name: string, old: number, now: number) => [
    {
        message: 'battleLog.dm.hpChanged',
        params: { name, old, new: now },
    },
];

const nameOf = (p: typeof HERO) => p.basicInfo.name;

const hpOf = (p: typeof HERO) => p.combatStats.currentHp;

describe('the DM sets the HP of somebody by hand', () => {
    it('the players hear that the HP of an enemy changed, not the numbers', async () => {
        const out = await setHp('foe', 3);

        const told = [
            {
                message: 'battleLog.dm.hpChangedHidden',
                params: { name: nameOf(FOE) },
            },
        ];

        expect(lineOf(out.public)).toEqual(told);
        expect(lineOf(out.dm)).toEqual(exact(nameOf(FOE), hpOf(FOE), 3));
    });

    it('the HP of a hero are told in full', async () => {
        const out = await setHp('hero', 3);

        expect(lineOf(out.public)).toEqual(exact(nameOf(HERO), hpOf(HERO), 3));
    });

    it('GET tells a player the same as the frame, and the DM everything', async () => {
        const {
            dm: { log },
            public: frame,
        } = await setHp('foe', 3);

        const read = async (isDM: boolean) => {
            const res = await readBattleScene(PARAMS, {
                ...memoryPipeline(loadedOf(before, isDM)).deps,
                getUserId: async () => (isDM ? DM_IDS[0] : 'u1'),
                loadRecentEvents: async () => log,
            });

            const { battleLog } = (await res.json()) as BattleScene;

            return battleLog.flatMap((e) => e.log ?? []);
        };

        expect(await read(false)).toEqual(lineOf(frame));
        expect(await read(true)).toEqual(exact(nameOf(FOE), hpOf(FOE), 3));
    });
});
