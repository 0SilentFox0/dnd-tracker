import {
    attributesOf,
    type Ruleset,
    type SpellMagic,
} from '@/lib/utils/battle/kit';
import type { SystemConditionResult } from '@/lib/utils/rules/systems/types';
import {
    DISARM_CONDITION,
    isWfrpConditionKey,
    WfrpArmourWearSchema,
    WfrpCleanseSchema,
} from '@/systems/wfrp/rules/public';
import { applyWfrpArmourWear } from '@/systems/wfrpmagic/rules/attribute/armour-wear';
import { applyWfrpBackfire } from '@/systems/wfrpmagic/rules/attribute/backfire';
import { applyWfrpBodyEffects } from '@/systems/wfrpmagic/rules/attribute/body-effects';
import { applyWfrpCleanse } from '@/systems/wfrpmagic/rules/attribute/cleanse';
import {
    applyAttributeEntry,
    applyDisarmEntry,
    type AttributeCast,
    type AttributeRun,
} from '@/systems/wfrpmagic/rules/attribute/entry';
import { applyWfrpSlay } from '@/systems/wfrpmagic/rules/attribute/slay';
import {
    applyVariantSuffocate,
    castVariantOf,
    variantAttributes,
    withVariantExtras,
} from '@/systems/wfrpmagic/rules/attribute/variant';
import type { BattleParticipant } from '@/types/battle';
import type { LogLine } from '@/types/text';

const conditionEntries = (magic: SpellMagic, cast?: AttributeCast) =>
    [
        ...attributesOf(magic),
        ...variantAttributes(castVariantOf(cast?.effects)),
    ].filter(
        (e) =>
            isWfrpConditionKey(e.condition) &&
            (!e.ifState || isWfrpConditionKey(e.ifState.swap))
    );

export function wfrpLoreAttribute(
    ps: BattleParticipant[],
    targetIds: string[],
    magic: SpellMagic,
    round: number,
    rules?: Ruleset,
    cast?: AttributeCast
): SystemConditionResult {
    const { casterId, rng, sl = 0 } = cast ?? {};

    const run: AttributeRun = {
        targetIds,
        round,
        caster: ps.find((p) => p.basicInfo.id === casterId),
        rules,
        cast,
    };

    const castEffects = withVariantExtras(cast?.effects);

    let participants = ps;

    const messages: LogLine[] = [];

    const take = (step: SystemConditionResult) => {
        participants = step.participants;
        messages.push(...step.messages);
    };

    for (const entry of conditionEntries(magic, cast))
        take(applyAttributeEntry(participants, entry, run));

    for (const entry of attributesOf(magic))
        if (entry.condition === DISARM_CONDITION)
            take(applyDisarmEntry(participants, entry, run));

    take(applyWfrpSlay(participants, castEffects, targetIds, rules));

    let itemsSpent = 0;

    for (const e of castEffects) {
        const parsed = WfrpCleanseSchema.safeParse(e);

        if (!parsed.success) continue;

        const cleansed = applyWfrpCleanse(participants, parsed.data, {
            casterId,
            targetIds,
            sl,
            rules,
            rng,
            round,
        });

        itemsSpent += cleansed.removed;
        take(cleansed);
    }

    for (const e of castEffects) {
        const parsed = WfrpArmourWearSchema.safeParse(e);

        if (parsed.success)
            take(
                applyWfrpArmourWear(participants, parsed.data, {
                    targetIds,
                    rng,
                })
            );
    }

    take(
        applyVariantSuffocate(participants, castEffects, {
            casterId,
            targetIds,
            round,
        })
    );

    take(
        applyWfrpBackfire(participants, castEffects, {
            casterId,
            sl,
            round,
            rules,
            rng,
        })
    );

    take(
        applyWfrpBodyEffects(participants, castEffects, {
            casterId,
            targetIds,
            woundedIds: cast?.woundedIds,
            itemsSpent,
            sl,
            round,
            rules,
            rng,
            map: cast?.map,
        })
    );

    return { participants, messages };
}
