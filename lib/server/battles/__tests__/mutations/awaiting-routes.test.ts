import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

import '@/lib/server/systems/registry';
import { getBattleOperation } from '@/lib/server/battles/operations/operations';

const ROOT = join(process.cwd(), 'app/api/campaigns/[id]/battles/[battleId]');

// module actions are served by the single system/[action] route
const SYSTEM_ACTIONS = [
    'channel',
    'condition-test',
    'core-action',
    'crit-choice',
    'legendary',
    'morale-check',
    'system-condition',
];

function routes(dir: string): string[] {
    return readdirSync(dir).flatMap((name) => {
        const path = join(dir, name);

        if (statSync(path).isDirectory()) return routes(path);

        return name === 'route.ts' ? [path] : [];
    });
}

async function allowing(
    flag: 'allowWhileAwaitingDm' | 'allowWhileCritPending'
): Promise<string[]> {
    const named = routes(ROOT).flatMap((file) => {
        const operation = /operation: ['"]([^'"]+)['"]/.exec(
            readFileSync(file, 'utf8')
        )?.[1];

        return operation
            ? [{ operation, name: relative(ROOT, join(file, '..')) }]
            : [];
    });

    const all = [
        ...named,
        ...SYSTEM_ACTIONS.map((action) => ({
            operation: action,
            name: action,
        })),
    ];

    const found = await Promise.all(
        all.map(async ({ operation, name }) => {
            const definition = await getBattleOperation(operation, {
                id: 'campaign',
                battleId: 'battle',
                participantId: 'participant',
            });

            return definition[flag] ? name : null;
        })
    );

    return found.filter((name): name is string => name !== null).sort();
}

describe('allowWhileAwaitingDm', () => {
    it('лише рішення щодо резерву, адмінка, кидок перевірки та morale-check працюють під час очікування ДМ', async () => {
        expect(await allowing('allowWhileAwaitingDm')).toEqual([
            'add-participant',
            'check-roll',
            'complete',
            'crit-choice',
            'morale-check',
            'participants/[participantId]',
            'plan',
            'plan-resolve',
            'refresh-sources',
            'reset',
            'reveal-participant',
            'rollback',
        ]);
    });

    it('allowWhileCritPending: лише вибір крита, вікно контрзаклинання, кидок перевірки, завершення, скидання й відкат', async () => {
        expect(await allowing('allowWhileCritPending')).toEqual([
            'check-roll',
            'complete',
            'counter-window',
            'crit-choice',
            'plan',
            'reset',
            'rollback',
        ]);
    });
});
