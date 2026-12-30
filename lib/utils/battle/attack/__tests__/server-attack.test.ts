import { describe, expect, it } from 'vitest';

import { retaliate, SWORD, swordUnit } from './helpers';

import { ParticipantSide } from '@/lib/constants/battle';
import { resolved, seq } from '@/lib/utils/abilities/__tests__/fixtures';
import { resolveServerAttack } from '@/lib/utils/battle/attack/server-attack';
import type { ActionFlow } from '@/lib/utils/battle/common/action-flow';
import { eventTextOf } from '@/lib/utils/battle/log/__tests__/event-text';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';

const flowOf = (
    ps: ReturnType<typeof swordUnit>[],
    rng: () => number
): ActionFlow => ({
    ps,
    messages: [],
    summons: [],
    ctx: { round: 1, rng, rules: DEFAULT_RULES },
});

describe('resolveServerAttack', () => {
    it('заголовок залежить від label; відсіч збігається з resolveRetaliation', () => {
        const run = (label: 'retaliation' | 'opportunity' | 'readied') => {
            const rng = seq(0.85);

            const ps = [
                swordUnit('a', ParticipantSide.ALLY),
                swordUnit('d', ParticipantSide.ENEMY),
            ];

            return resolveServerAttack({
                flow: flowOf(ps, rng),
                attackerId: 'd',
                targetId: 'a',
                attack: SWORD,
                currentRound: 1,
                battleId: 'b1',
                rng,
                label,
            });
        };

        expect(
            eventTextOf(run('readied').battleAction).startsWith(
                'Підготовлена атака:'
            )
        ).toBe(true);
        expect(
            eventTextOf(run('opportunity').battleAction).startsWith(
                'Атака можливості:'
            )
        ).toBe(true);
        expect(
            eventTextOf(run('retaliation').battleAction).startsWith('Відсіч:')
        ).toBe(true);
        expect(run('retaliation').hit).toBe(true);
        expect(
            eventTextOf(
                retaliate([
                    swordUnit('a', ParticipantSide.ALLY),
                    swordUnit('d', ParticipantSide.ENEMY),
                ])?.battleAction as never
            )
        ).toBe(
            `Відсіч: d б'є у відповідь | ${eventTextOf(run('retaliation').battleAction)}`
        );
    });

    it('промах: hit=false, ціль не падає', () => {
        const rng = seq(0.05);

        const ps = [
            swordUnit('a', ParticipantSide.ALLY),
            swordUnit('d', ParticipantSide.ENEMY),
        ];

        const r = resolveServerAttack({
            flow: flowOf(ps, rng),
            attackerId: 'd',
            targetId: 'a',
            attack: SWORD,
            currentRound: 1,
            battleId: 'b1',
            rng,
            label: 'readied',
        });

        expect(r).toMatchObject({ hit: false, downed: false });
    });

    it('weapon damage dice go through roll modifiers and the use is recorded', () => {
        const floor = resolved({
            id: 'gwf',
            trigger: { event: 'passive' },
            limits: { perTurn: 1 },
            effects: [
                { kind: 'rollModifier', roll: 'damage', mode: 'floor', min: 6 },
            ],
        } as never);

        const run = (abilities: ReturnType<typeof resolved>[]) => {
            let n = 0;

            const rng = () => (n++ === 0 ? 0.85 : 0);

            const flow = flowOf(
                [
                    swordUnit('a', ParticipantSide.ALLY),
                    swordUnit('d', ParticipantSide.ENEMY, abilities),
                ],
                rng
            );

            const r = resolveServerAttack({
                flow,
                attackerId: 'd',
                targetId: 'a',
                attack: SWORD,
                currentRound: 1,
                battleId: 'b1',
                rng,
                label: 'readied',
            });

            const hp = flow.ps.find((p) => p.basicInfo.id === 'a')?.combatStats
                .currentHp;

            const d = flow.ps.find((p) => p.basicInfo.id === 'd');

            return { hit: r.hit, hp, used: d?.battleData.abilityUsage };
        };

        const plain = run([]);

        const lifted = run([floor]);

        expect(plain.hit).toBe(true);
        expect(lifted.hp ?? 0).toBeLessThan(plain.hp ?? 0);
        expect(lifted.used?.[floor.key]?.turn).toBe(1);
    });
});
