import { SPELL_RANK_CAP } from '@/lib/constants/spells/spells';
import { textRef } from '@/lib/i18n/translate/text-ref';
import { abilityLabel } from '@/lib/utils/abilities/build/resolve';
import {
    findParticipant,
    updateParticipant,
} from '@/lib/utils/abilities/engine/core/participants';
import { each } from '@/lib/utils/abilities/registry/effects/each';
import {
    drainReserve,
    restoreReserve,
} from '@/lib/utils/abilities/registry/effects/state/magic-pool';
import type { EffectApplyInput, EffectApplyResult } from '@/lib/utils/abilities/registry/effects/types';
import type { Effect } from '@/lib/utils/abilities/schema';
import { paysWithoutSlots } from '@/lib/utils/battle/spell/pay/units';
import { hasSpellSlots } from '@/lib/utils/rules/spell-slots';
import { slotLevel, slotRestoreOrder } from '@/lib/utils/spells/slot-keys';
import type { ResolvedAbility } from '@/types/abilities';
import type { LogLine } from '@/types/text';

const flag = (value: unknown): string => String(!!value);

type Of<K extends Effect['kind']> = Extract<Effect, { kind: K }>;

const noSlots = (input: {
    ability: Pick<ResolvedAbility, 'name' | 'label'>;
    participants: EffectApplyResult['participants'];
}): EffectApplyResult => ({
    participants: input.participants,
    messages: [
        textRef('abilityText.log.noSlots', { ability: abilityLabel(input.ability) }),
    ],
});

/** Slot effects act on whatever pays for the target's spells; the targets with slots go through `onSlots` */
function byPayment<E extends Effect>(
    input: EffectApplyInput<E>,
    onSlots: (input: EffectApplyInput<E>) => EffectApplyResult,
    onReserve: (
        p: EffectApplyResult['participants'][number]
    ) => ReturnType<typeof restoreReserve>
): EffectApplyResult {
    const others = input.participants
        .filter(
            (p) =>
                input.targetIds.includes(p.basicInfo.id) && paysWithoutSlots(p)
        )
        .map((p) => p.basicInfo.id);

    if (!others.length) return onSlots(input);

    const result = onSlots({
        ...input,
        targetIds: input.targetIds.filter((id) => !others.includes(id)),
    });

    let ps = result.participants;

    const messages = [...result.messages];

    let noEffect = false;

    for (const id of others) {
        const p = findParticipant(ps, id);

        const change = p && onReserve(p);

        if (!change) {
            noEffect = true;
            continue;
        }

        ps = updateParticipant(ps, id, () => change.participant);
        messages.push(...change.messages);
    }

    if (noEffect)
        messages.push(
            textRef('abilityText.log.slotNoEffect', {
                ability: abilityLabel(input.ability),
            })
        );

    return { ...result, participants: ps, messages };
}

export function applyRestoreSpellSlot(
    input: EffectApplyInput<Of<'restoreSpellSlot'>>
): EffectApplyResult {
    const { effect, event } = input;

    if (!hasSpellSlots(input.ctx.rules)) return noSlots(input);

    const castLevel =
        effect.level === 'cast' && event.type === 'spellCast'
            ? event.slotLevel
            : undefined;

    if (
        effect.level === 'cast' &&
        (!castLevel || castLevel > (effect.maxSlotLevel ?? SPELL_RANK_CAP))
    )
        return { participants: input.participants, messages: [] };

    return byPayment(
        input,
        (slotInput) => restoreSlots(slotInput, castLevel),
        (p) => restoreReserve(input, p, castLevel)
    );
}

function restoreSlots(
    input: EffectApplyInput<Of<'restoreSpellSlot'>>,
    castLevel: number | undefined
): EffectApplyResult {
    const { ability, effect, event } = input;

    return each(
        input,
        (p) => {
            const slots = p.spellcasting.spellSlots;

            const spentKey =
                event.type === 'spellCast' &&
                event.slotKey &&
                slots[event.slotKey] &&
                slots[event.slotKey].current < slots[event.slotKey].max
                    ? event.slotKey
                    : undefined;

            const level = spentKey ?? (castLevel
                ? slotRestoreOrder(slots).find(
                      (l) =>
                          slotLevel(slots, l) === castLevel &&
                          slots[l].current < slots[l].max
                  )
                : slotRestoreOrder(slots).find(
                      (l) => slots[l].current < slots[l].max
                  ));

            if (!level) return null;

            const slot = slots[level];

            return {
                ...p,
                spellcasting: {
                    ...p.spellcasting,
                    spellSlots: {
                        ...slots,
                        [level]: {
                            ...slot,
                            current: Math.min(
                                slot.max,
                                slot.current + effect.count
                            ),
                        },
                    },
                },
            };
        },
        (names) =>
            textRef('abilityText.log.restoreSlot', {
                ability: abilityLabel(ability),
                target: names,
                count: effect.count,
            })
    );
}

export function applyDrainSpellSlot(
    input: EffectApplyInput<Of<'drainSpellSlot'>>
): EffectApplyResult {
    if (!hasSpellSlots(input.ctx.rules)) return noSlots(input);

    return byPayment(input, drainSlots, (p) => drainReserve(input, p));
}

function drainSlots(
    input: EffectApplyInput<Of<'drainSpellSlot'>>
): EffectApplyResult {
    const { effect } = input;

    let ps = input.participants;

    const messages: LogLine[] = [];

    for (const id of input.targetIds) {
        const p = findParticipant(ps, id);

        if (!p) continue;

        const slots = { ...p.spellcasting.spellSlots };

        const lost: string[] = [];

        for (let i = 0; i < effect.count; i++) {
            const level = Object.keys(slots)
                .filter((l) => slots[l].current > 0)
                .sort((a, b) => slotLevel(slots, b) - slotLevel(slots, a))[0];

            if (!level) break;

            slots[level] = {
                ...slots[level],
                current: slots[level].current - 1,
            };
            lost.push(level);
        }

        if (!lost.length) continue;

        ps = updateParticipant(ps, id, (t) => ({
            ...t,
            spellcasting: { ...t.spellcasting, spellSlots: slots },
        }));
        messages.push(
            ...lost.map((l) =>
                textRef('abilityText.log.drainSlot', {
                    target: p.basicInfo.name,
                    hasLevel: flag(!Number.isNaN(Number(l))),
                    level: l,
                })
            )
        );
    }

    return { participants: ps, messages };
}
