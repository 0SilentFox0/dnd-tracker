import { json, MAPS, type SeedCtx, type Tx } from './lib';

import { DEMO_RULES } from '@/data/example-demo-content';


export async function seedBattles(
    tx: Tx,
    { campaignId, ids }: SeedCtx,
    unitParticipants: (
        rows: Array<{ name: string; side: 'ally' | 'enemy'; quantity?: number }>
    ) => Array<Record<string, unknown>>
) {
    const heroIds = Object.values(ids.characters);

        const wildfire = {
            kind: 'hazard' as const,
            label: 'Wildfire',
            damage: { dice: '1d6', type: 'fire' },
        };

        const roots = { kind: 'difficult' as const, label: 'Thick roots' };

        const groveMap = {
            cols: 15,
            rows: 21,
            background: MAPS.battle,
            opacity: 0.05,
            weather: 'embers',
            terrain: {
                ...Object.fromEntries(
                    ['7:7', '5:9', '7:9', '9:9', '7:11'].map((key) => [
                        key,
                        wildfire,
                    ])
                ),
                ...Object.fromEntries(
                    ['2:13', '4:13', '4:15', '11:13', '11:15', '12:15', '12:16', '5:16'].map(
                        (key) => [key, roots]
                    )
                ),
            },
        };

        const heroParticipants = heroIds.map((id) => ({
            id,
            type: 'character',
            side: 'ally',
        }));

        const mazeMap = {
            cols: 9,
            rows: 12,
            background: MAPS.battle,
            opacity: 0.05,
            maze: {
                difficulty: 'medium',
                marks: {},
                exit: { x: 8, y: 6 },
                walls: [
                    '3:0:e',
                    '3:1:e',
                    '3:2:e',
                    '3:3:e',
                    '6:4:e',
                    '6:5:e',
                    '6:6:e',
                    '1:8:s',
                    '2:8:s',
                    '3:8:s',
                    '5:9:e',
                    '5:10:e',
                ],
                teleports: [
                    [
                        { x: 5, y: 10 },
                        { x: 7, y: 2 },
                    ],
                ],
                fog: ['4:5', '4:6'],
                dark: false,
            },
        };

        await tx.battleScene.createMany({
            data: [
                {
                    id: ids.battles.grove,
                    campaignId: campaignId,
                    name: 'Briar Warden at the Listening Grove',
                    description:
                        'A standard encounter: silence the damaged fork, defend the clearing, or calm the guardian.',
                    status: 'prepared',
                    participants: json([
                        ...heroParticipants,
                        ...unitParticipants([
                            { name: 'Scout', side: 'ally' },
                            { name: 'Guard Captain', side: 'ally' },
                            { name: 'Priest Acolyte', side: 'ally' },
                            { name: 'Treant', side: 'enemy' },
                            {
                                name: 'Giant Wolf Spider',
                                side: 'enemy',
                                quantity: 2,
                            },
                        ]),
                    ]),
                    map: json(groveMap),
                    rules: json(DEMO_RULES),
                },
                {
                    id: ids.battles.maze,
                    campaignId: campaignId,
                    name: 'The Root Vault Labyrinth',
                    description:
                        'A maze-mode encounter with a marked exit, echo passages and two linked teleports.',
                    status: 'prepared',
                    participants: json([
                        ...heroParticipants.slice(0, 2),
                        ...unitParticipants([
                            { name: 'Scout', side: 'ally' },
                            { name: 'Lich', side: 'enemy' },
                        ]),
                    ]),
                    map: json(mazeMap),
                    rules: json(DEMO_RULES),
                },
            ],
        });
}
