'use client';

import { TriangleAlert } from 'lucide-react';

import { ConversionTable } from '../magic/ConversionTable';
import { ChangeRow } from './ChangeRow';
import { type SectionLabel, useVersionLabels } from './useVersionLabels';

import { useTranslator } from '@/lib/i18n/react/use-translator';
import { formatText } from '@/lib/i18n/translate/text-ref';
import type {
    RestoreWarning,
    RuleChange,
    RulesVersionPreview,
    RulesVersionSummary,
} from '@/types/rules-history';

function Changes({
    changes,
    labelOf,
}: {
    changes: readonly RuleChange[];
    labelOf: SectionLabel;
}) {
    return (
        <ul className="space-y-1">
            {changes.map((change) => (
                <ChangeRow
                    key={`${change.section}.${change.item}`}
                    change={change}
                    labelOf={labelOf}
                />
            ))}
        </ul>
    );
}

function Made({
    version,
    made,
    labelOf,
}: {
    version: RulesVersionSummary;
    made: RulesVersionPreview['made'];
    labelOf: SectionLabel;
}) {
    const t = useTranslator('rulesBuilder');

    const { sections } = useVersionLabels(labelOf);

    // the first version has no predecessor: it was never removed
    if (version.number === 1 || version.source === 'initial')
        return <p>{t('history.initial')}</p>;

    if (!made)
        return (
            <p>
                {t('history.previousRemoved')}{' '}
                {sections(version.changed).join(', ')}
            </p>
        );

    if (made.length === 0)
        return (
            <p>
                {t(
                    version.changed.length > 0
                        ? 'history.noChanges'
                        : 'history.disabledOnly'
                )}
            </p>
        );

    return <Changes changes={made} labelOf={labelOf} />;
}

function useWarningText() {
    const t = useTranslator('rulesBuilder');

    const terms = useTranslator('gameTerms');

    const root = useTranslator();

    return (warning: RestoreWarning): string => {
        switch (warning.code) {
            case 'conditionsKept':
                return t('history.warnings.conditionsKept', {
                    names: warning.names.join(', '),
                });
            case 'mechanicsOff':
                return t('history.warnings.mechanicsOff', {
                    names: warning.names
                        .map((name) => formatText(root, name))
                        .join(', '),
                });
            case 'heroesRecalculated':
                return t('history.warnings.heroesRecalculated', {
                    names: warning.modules
                        .map((id) => terms(`module.${id}.name`))
                        .join(', '),
                });
            default:
                return t('history.warnings.modulesKept');
        }
    };
}

export function VersionPreview({
    version,
    preview,
    labelOf,
}: {
    version: RulesVersionSummary;
    preview: RulesVersionPreview;
    labelOf: SectionLabel;
}) {
    const t = useTranslator('rulesBuilder');

    const warningText = useWarningText();

    const { changes, warnings, blocked } = preview.restore;

    return (
        <div className="space-y-5">
            <section className="space-y-2">
                <h3 className="text-sm tracking-wide text-hud-muted uppercase">
                    {t('history.made')}
                </h3>
                <Made version={version} made={preview.made} labelOf={labelOf} />
            </section>
            <section className="space-y-2">
                <h3 className="text-sm tracking-wide text-hud-muted uppercase">
                    {t('history.ifRestored')}
                </h3>
                {preview.same ? (
                    <p>{t('history.same')}</p>
                ) : changes.length > 0 ? (
                    <Changes changes={changes} labelOf={labelOf} />
                ) : (
                    blocked !== 'unreadable' && (
                        <p>{t('history.disabledOnly')}</p>
                    )
                )}
                {warnings.map((warning) => (
                    <p key={warning.code} className="flex gap-2 text-hud-ink">
                        <TriangleAlert
                            aria-hidden
                            className="mt-0.5 size-4 shrink-0 text-amber-500"
                        />
                        {warningText(warning)}
                    </p>
                ))}
                {preview.conversion && (
                    <ConversionTable conversion={preview.conversion} />
                )}
                {blocked && (
                    <p role="alert" className="text-destructive">
                        {t(`history.blocked.${blocked}`)}
                    </p>
                )}
            </section>
        </div>
    );
}
