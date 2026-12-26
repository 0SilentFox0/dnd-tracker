'use client';

import type { SectionLabel } from './useVersionLabels';

import { useTranslator } from '@/lib/i18n/react/use-translator';
import { formatText } from '@/lib/i18n/translate/text-ref';
import type { RuleChange } from '@/types/rules-history';

function useChangeValue() {
    const t = useTranslator('rulesBuilder');

    const terms = useTranslator('gameTerms');

    const root = useTranslator();

    return (change: RuleChange): string => {
        switch (change.kind) {
            case 'toggle': {
                const word = (on: boolean) =>
                    t(on ? 'history.on' : 'history.off');

                return `${word(change.before)} → ${word(change.after)}`;
            }
            case 'number':
                return `${change.before} → ${change.after}`;
            case 'list': {
                const isModules = change.section === 'system';

                return (['added', 'removed', 'edited'] as const)
                    .filter((part) => change[part].length > 0)
                    .map((part) =>
                        t(`history.${part}`, {
                            names: change[part]
                                .map((name) =>
                                    isModules && typeof name === 'string'
                                        ? terms(`module.${name}.name`)
                                        : formatText(root, name)
                                )
                                .join(', '),
                        })
                    )
                    .join('; ');
            }
            default:
                return t('history.changed');
        }
    };
}

export function ChangeRow({
    change,
    labelOf,
}: {
    change: RuleChange;
    labelOf: SectionLabel;
}) {
    const t = useTranslator('rulesBuilder');

    const rules = useTranslator('rules');

    const value = useChangeValue();

    const key = `sections.${change.section}.${change.item}`;

    const item =
        change.section === 'system'
            ? t(`history.items.${change.item}`)
            : rules.has(key)
              ? rules(key)
              : null;

    return (
        <li className="flex flex-wrap justify-between gap-x-4">
            <span>
                {labelOf(change.section)}
                {item && ` · ${item}`}
            </span>
            <span className="text-hud-muted">{value(change)}</span>
        </li>
    );
}
