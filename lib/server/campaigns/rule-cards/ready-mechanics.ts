import 'server-only';
import type { Translator } from '@/lib/i18n/translate/translator';
import type { CustomMechanic } from '@/lib/utils/rules/mechanics/custom-mechanics';
import { READY_MECHANICS } from '@/lib/utils/rules/mechanics/ready/catalog';
import type { ReadyMechanicId } from '@/lib/utils/rules/mechanics/ready/ids';
import { isModified } from '@/lib/utils/rules/mechanics/ready/seed';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { RuleCard } from '@/types/rule-book';

/** Which parts the hand written text of a ready mechanic has, under `ruleBook.ready.<id>` */
const READY_CARDS: Record<
    ReadyMechanicId,
    { steps: number; results?: true }
> = {
    courage: { steps: 2, results: true },
    panic: { steps: 1, results: true },
    counterBlow: { steps: 2 },
    opportunity: { steps: 2 },
};

/** The hand written texts name the courage scale by its own name, so a renamed one makes them wrong */
export function isHandWritten(
    m: CustomMechanic,
    rules: Ruleset
): m is CustomMechanic & { ready: ReadyMechanicId } {
    if (!m.ready || isModified(m, rules)) return false;

    const { scale } = READY_MECHANICS[m.ready];

    return !scale || !rules.scales.list.find((s) => s.ready === scale)?.name;
}

export function readyCard(
    t: Translator,
    id: ReadyMechanicId
): Pick<RuleCard, 'gist' | 'when' | 'steps' | 'results' | 'example'> {
    const key = `ruleBook.ready.${id}`;

    const { steps, results } = READY_CARDS[id];

    return {
        gist: t(`${key}.gist`),
        when: t(`${key}.when`),
        steps: Array.from({ length: steps }, (_, i) =>
            t(`${key}.steps.${i}`)
        ),
        ...(results && {
            results: ['success', 'fail'].map((r) => ({
                label: t(`${key}.results.${r}.label`),
                text: t(`${key}.results.${r}.text`),
            })),
        }),
        example: t(`${key}.example`),
    };
}
