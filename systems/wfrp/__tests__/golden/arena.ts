import type { z } from 'zod';

import { comparable } from './golden';
import { CAMPAIGN, grimRules } from './grim-pack';
import type { Edition } from './heroes';

import type {
    attackBodyInputSchema,
    castSpellInputSchema,
} from '@/lib/schemas/battle/battles';
import { context } from '@/lib/server/battles/__tests__/mutations/fixtures';
import { createAttackMutation } from '@/lib/server/battles/mutations/attack/attack-mutation';
import { createCounterWindowMutation } from '@/lib/server/battles/mutations/counter-window/counter-window-mutation';
import { nextTurnMutation } from '@/lib/server/battles/mutations/next-turn/next-turn-mutation';
import { createSpellMutation } from '@/lib/server/battles/mutations/spell/spell-mutation';
import { mutateSystemOperation } from '@/lib/server/battles/operations/system-operations';
import { eventTextOf } from '@/lib/utils/battle/log/__tests__/event-text';
import { lineText } from '@/lib/utils/battle/log/lines';
import type {
    BattleMutationContext,
    MutationResult,
} from '@/lib/utils/battle/pipeline/run-battle-mutation';
import { applyScenePatch } from '@/lib/utils/battle/scene-state';
import { BattleRuleError, dmEvent } from '@/lib/utils/battle/store';
import { runJoinTests } from '@/lib/utils/battle/turn/round/join-triggers';
import { isRecord } from '@/lib/utils/common/records/is-record';
import { stableStringify } from '@/lib/utils/common/records/stable-stringify';
import { mulberry32 } from '@/lib/utils/common/rng';
import type { BattleParticipant } from '@/types/battle';

export const DM = 'dm';

/** What a step left behind, by path; `null` stands for a value that is gone */
function changes(a: unknown, b: unknown, path = ''): Record<string, unknown> {
    if (stableStringify(a) === stableStringify(b)) return {};

    if (!isRecord(a) || !isRecord(b)) return { [path]: b ?? null };

    return Object.assign(
        {},
        ...[...new Set([...Object.keys(a), ...Object.keys(b)])].map((key) =>
            changes(a[key], b[key], path ? `${path}.${key}` : key)
        )
    );
}

type Attack = Omit<z.input<typeof attackBodyInputSchema>, 'attackerId'>;

type Cast = Partial<z.input<typeof castSpellInputSchema>> & { spellId: string };

/** Side by side unless a place is given: without a map only the cells tell who is adjacent */
const placed = (participants: BattleParticipant[]) =>
    participants.map((p, x) =>
        p.battleData.position
            ? p
            : { ...p, battleData: { ...p.battleData, position: { x, y: 0 } } }
    );

/** A battle driven through the same mutations as the routes; every step is recorded */
export class Arena {
    readonly steps: unknown[] = [];

    ctx: BattleMutationContext;

    constructor(edition: Edition, participants: BattleParticipant[], seed = 1) {
        const base = context();

        this.ctx = {
            ...base,
            scene: { ...base.scene, campaignId: CAMPAIGN },
            meta: { ...base.meta, rules: grimRules(edition) },
            participants: placed(participants),
            userId: DM,
            isDM: true,
            rng: mulberry32(seed),
        };
    }

    of(id: string): BattleParticipant {
        return this.ctx.participants.find((p) => p.basicInfo.id === id)!;
    }

    private async step(
        label: string,
        run: () => MutationResult | Promise<MutationResult>
    ): Promise<void> {
        const before = this.ctx.participants;

        let out: MutationResult;

        try {
            out = await run();
        } catch (error) {
            if (!(error instanceof BattleRuleError)) throw error;

            this.steps.push({ step: label, refused: error.message });

            return;
        }

        this.ctx = {
            ...this.ctx,
            scene: applyScenePatch(this.ctx.scene, out.scene ?? {}),
            participants: out.participants,
            pending: out.pending,
        };

        this.steps.push({
            step: label,
            uk: out.events.map((e) => eventTextOf(e)),
            en: out.events.map((e) => eventTextOf(e, 'en')),
            changed: Object.fromEntries(
                out.participants.map((p, i) => [
                    p.basicInfo.id,
                    changes(comparable(before[i]), comparable(p)),
                ])
            ),
        });

        const shown = this.ctx.scene.pendingChoice?.shown;

        const windowId = isRecord(shown) && shown.windowId;

        if (typeof windowId === 'string')
            await this.step(`${label}: the window is closed`, () =>
                createCounterWindowMutation()(this.ctx, {
                    action: 'closeAll',
                    windowId,
                })
            );
    }

    act(name: string, participantId: string, body: object = {}) {
        return this.step(
            `${name} ${participantId} ${JSON.stringify(body)}`,
            () =>
                mutateSystemOperation(name, 'unsupported')(this.ctx, {
                    participantId,
                    ...body,
                })
        );
    }

    attack(attackerId: string, body: Attack) {
        return this.step(`attack ${attackerId} ${JSON.stringify(body)}`, () =>
            createAttackMutation()(this.ctx, {
                attackerId,
                damageRolls: [],
                endTurn: false,
                ...body,
            } as never)
        );
    }

    cast(casterId: string, body: Cast) {
        return this.step(`cast ${casterId} ${JSON.stringify(body)}`, () =>
            createSpellMutation()(this.ctx, {
                casterId,
                targetIds: [],
                diceRolls: [],
                ...body,
            } as never)
        );
    }

    /** The Psychology tests of the battle start */
    meet() {
        return this.step('the sides meet', () => {
            const { participants, meta, scene, rng } = this.ctx;

            const { joinTests, ...met } = runJoinTests(participants, {
                round: scene.round,
                rng: rng!,
                rules: meta.rules,
            });

            return {
                ...met,
                pending: this.ctx.pending,
                events: [
                    dmEvent(scene.round, lineText(joinTests.lines, ' | ')),
                ],
            };
        });
    }

    endTurn() {
        return this.step('the turn ends', () => nextTurnMutation(this.ctx));
    }
}
