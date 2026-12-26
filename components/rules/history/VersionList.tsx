'use client';

import { type SectionLabel, useVersionLabels } from './useVersionLabels';

import { Button } from '@/components/ui/button';
import { useTranslator } from '@/lib/i18n/react/use-translator';
import type { RulesVersionSummary } from '@/types/rules-history';

const SHOWN_SECTIONS = 2;

export function VersionList({
    versions,
    labelOf,
    onSelect,
}: {
    versions: readonly RulesVersionSummary[];
    labelOf: SectionLabel;
    onSelect: (number: number) => void;
}) {
    const t = useTranslator('rulesBuilder');

    const { date, who, sections } = useVersionLabels(labelOf);

    return (
        <ul className="divide-y divide-hud-rule" data-slot="rules-versions">
            {versions.map((version) => {
                const names = sections(version.changed);

                const rest = names.length - SHOWN_SECTIONS;

                return (
                    <li
                        key={version.number}
                        className="flex items-center justify-between gap-3 py-3"
                    >
                        <div className="min-w-0">
                            <p>
                                {date(version)} · {who(version)}
                            </p>
                            {names.length > 0 && (
                                <p className="text-sm text-hud-muted">
                                    {names.slice(0, SHOWN_SECTIONS).join(', ')}
                                    {rest > 0 &&
                                        ` ${t('history.more', { count: rest })}`}
                                </p>
                            )}
                        </div>
                        {version.isCurrent ? (
                            <span className="shrink-0 text-sm text-hud-muted">
                                {t('history.current')}
                            </span>
                        ) : (
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                className="shrink-0"
                                onClick={() => onSelect(version.number)}
                            >
                                {t('history.view')}
                            </Button>
                        )}
                    </li>
                );
            })}
        </ul>
    );
}
