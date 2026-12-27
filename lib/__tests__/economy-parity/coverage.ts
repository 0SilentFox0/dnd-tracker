// What the battles of a system actually exercised, so that an empty net shows
import { EffectMarker } from '@/lib/constants/battle';
import type { BattleParticipant } from '@/types/battle';

export type Counts = Record<string, number>;

export interface Seen {
    label: string;
    before: BattleParticipant[];
    after: BattleParticipant[];
    refusal?: { code: string; message: string };
}

const has = (p: BattleParticipant, marker: string) =>
    p.battleData.activeEffects.some((e) =>
        e.effects.some((d) => d.type === marker)
    );

const ownActionIds = (p: BattleParticipant) =>
    p.battleData.activeEffects
        .filter((e) => e.endsOn?.includes('ownAction'))
        .map((e) => e.id);

function countOne(
    add: (key: string) => void,
    was: BattleParticipant,
    now: BattleParticipant,
    turnPassed: boolean
) {
    const flags = [was.actionFlags, now.actionFlags] as const;

    const pool = [was, now].map((p) => p.battleData.pendingExtraActions ?? 0);

    if (pool[1] > pool[0] && !turnPassed) add('extraGranted');

    if (pool[1] < pool[0] && !turnPassed) add('extraSpent');

    if (now.battleData.restrictedActions && !was.battleData.restrictedActions)
        add('restricted');

    if (now.battleData.extraTurnActive && !was.battleData.extraTurnActive)
        add('extraTurn');

    if ((now.battleData.strikeBacks ?? 0) > (was.battleData.strikeBacks ?? 0))
        add('strikeBack');

    if (now.battleData.forcedAction && !was.battleData.forcedAction)
        add('forced');

    if (turnPassed) {
        if (now.actionFlags.hasUsedAction && has(now, EffectMarker.SKIP_ACTION))
            add('lostAction');

        return;
    }

    if (!flags[0].hasUsedAction && flags[1].hasUsedAction) add('mainSpent');

    if (!flags[0].hasUsedBonusAction && flags[1].hasUsedBonusAction)
        add('bonusSpent');

    if (!flags[0].hasUsedReaction && flags[1].hasUsedReaction)
        add('reactionSpent');

    if (
        has(now, EffectMarker.ACTION_OR_BONUS) &&
        !(flags[0].hasUsedAction && flags[0].hasUsedBonusAction) &&
        flags[1].hasUsedAction &&
        flags[1].hasUsedBonusAction
    )
        add('slow');

    const left = ownActionIds(now);

    if (ownActionIds(was).some((id) => !left.includes(id)))
        add('ownActionEnded');
}

export function count(counts: Counts, step: Seen): void {
    const add = (key: string) => {
        counts[key] = (counts[key] ?? 0) + 1;
    };

    const [verb, kind] = step.label.split(' ');

    const op = verb === 'window' ? `${verb}-${kind}` : verb;

    if (step.refusal) {
        add(`refused:${step.refusal.code}`);
        add(`refusedText:${step.refusal.message}`);
        add(`no:${op}`);

        if (step.refusal.code === 'action_used') add(`spent:${op}`);
    } else add(`ok:${op}`);

    for (const now of step.after) {
        const was = step.before.find(
            (p) => p.basicInfo.id === now.basicInfo.id
        );

        if (was && was !== now) countOne(add, was, now, op === 'next');
    }
}
