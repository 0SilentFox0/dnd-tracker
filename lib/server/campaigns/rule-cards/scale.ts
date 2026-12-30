import { nonEmpty, plainEffects } from './plain';

import 'server-only';
import { formatText } from '@/lib/i18n/translate/text-ref';
import type { Translator } from '@/lib/i18n/translate/translator';
import { describeScale } from '@/lib/server/campaigns/rule-text';
import { signedDelta } from '@/lib/utils/common/format/format';
import { mechanicLabel } from '@/lib/utils/rules/mechanics/custom-mechanics';
import { isModified } from '@/lib/utils/rules/mechanics/ready/seed';
import {
    type Scale,
    scaleLabel,
    type ScaleRecovery,
    type ScaleThreshold,
} from '@/lib/utils/rules/scales/schema';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { RuleCard } from '@/types/rule-book';

const bound = (n: number) => (n ? signedDelta(n) : '0');

function thresholdStep(
    t: Translator,
    { name, when, value, effects }: ScaleThreshold,
    rules: Ruleset
): string {
    const key = `ruleBook.scale.plain.${when}`;

    const args = { value: bound(value), name };

    if (!effects.length) return t(`${key}Bare`, args);

    return t(key, {
        ...args,
        effects:
            plainEffects(t, effects, rules) ?? t('ruleBook.plain.specialShort'),
    });
}

function recoveryStep(t: Translator, { on, to }: ScaleRecovery): string {
    const event = t(`ruleBook.scale.plain.on.${on}`);

    return to === 'start'
        ? t('ruleBook.scale.plain.toStart', { event })
        : t('ruleBook.scale.plain.change', { event, amount: signedDelta(to) });
}

/** What the standard mechanics of the courage scale do on each side of zero */
function courageResults(
    t: Translator,
    s: Scale,
    rules: Ruleset
): RuleCard['results'] {
    if (s.ready !== 'courage') return undefined;

    const sides = [
        ['courage', 'above'],
        ['panic', 'below'],
    ] as const;

    return nonEmpty(
        sides.flatMap(([ready, side]) => {
            const m = rules.customMechanics.list.find((x) => x.ready === ready);

            if (!m?.enabled || m.inBook === false || isModified(m, rules))
                return [];

            const name = formatText(t, mechanicLabel(m));

            return [
                {
                    label: t(`ruleBook.scale.plain.${side}`),
                    text: t('ruleBook.scale.plain.mayTrigger', { name }),
                },
            ];
        })
    );
}

export function scaleCard(
    t: Translator,
    s: Scale,
    rules: Ruleset,
    viewer: { dm: boolean } = { dm: false }
): RuleCard {
    const title = formatText(t, scaleLabel(s));

    const standard = s.ready === 'courage' && !s.name;

    const untouched =
        standard &&
        !s.description &&
        !s.thresholds.length &&
        !s.recovery.length;

    const own = 'ruleBook.ready.courageScale';

    const exact = () => nonEmpty(describeScale(t, s, rules).lines);

    return {
        title,
        facts: true,
        who: t(`ruleBook.appliesTo.${s.appliesTo}`),
        gist:
            s.description ||
            (standard
                ? t(`${own}.gist`)
                : t('ruleBook.scale.plain.own', { name: title })),
        steps: [
            t(`ruleBook.scale.plain.range.${s.keep}`, {
                min: bound(s.min),
                max: bound(s.max),
                start: bound(s.start),
            }),
            standard && s.keep === 'battle'
                ? t(`${own}.keep`)
                : t(`ruleBook.scale.plain.keep.${s.keep}`),
            standard && s.visibleTo === 'allies'
                ? t(`${own}.allies`)
                : `${t(`ruleBook.visibility.${s.visibleTo}`)}.`,
            ...(s.fear
                ? [t(standard ? `${own}.fear` : 'ruleBook.scale.plain.fear')]
                : []),
            ...s.thresholds.map((x) => thresholdStep(t, x, rules)),
            ...s.recovery.map((x) => recoveryStep(t, x)),
        ],
        results: courageResults(t, s, rules),
        ...(!untouched
            ? { exact: exact() }
            : viewer.dm && { exact: exact(), formula: true }),
    };
}
