'use client';
import { useState } from 'react';

import { DependencyCard } from './dependencies/DependencyCard';

import { PagerNav } from '@/components/common/shell/PagerNav';
import { ActionBar } from '@/components/ui/action-bar';
import { Button } from '@/components/ui/button';
import { COMPENDIUM_PAGE_SIZES } from '@/lib/constants/content/compendium-import';
import { usePager } from '@/lib/hooks/common';
import type { CompendiumImportController } from '@/lib/hooks/compendium-import';
import { useTranslator } from '@/lib/i18n/react/use-translator';
import type { CompendiumGraphRow } from '@/types/content/compendium-import';

export function CompendiumDependencies({
    wizard,
}: {
    wizard: CompendiumImportController;
}) {
    const t = useTranslator('compendium');

    const { preview, busy } = wizard.state;

    const [showAll, setShowAll] = useState(false);

    const all = preview?.graph ?? [];

    const statusByKey = new Map(
        (preview?.report.rows ?? []).map((row) => [
            row.canonicalKey,
            row.status,
        ])
    );

    const needsAttention = (row: CompendiumGraphRow) =>
        row.refs.some((ref) => ref.unresolved) ||
        (statusByKey.get(row.key) ?? 'create') !== 'unchanged';

    const shown = showAll ? all : all.filter(needsAttention);

    const hiddenCount = all.length - all.filter(needsAttention).length;

    const pager = usePager(shown, COMPENDIUM_PAGE_SIZES.graph);

    if (!preview) return null;

    return (
        <div className="space-y-3">
            <h3 className="hud-sc text-base text-hud-ink">
                {hiddenCount > 0 && !showAll
                    ? t('dependencies.titleCountOf', {
                          shown: shown.length,
                          total: all.length,
                      })
                    : t('dependencies.titleCount', { shown: shown.length })}
            </h3>
            <div>
                <div className="my-3 grid grid-cols-1 gap-3 @2xl:grid-cols-2 @5xl:grid-cols-3">
                    {pager.pageItems.map((row) => (
                        <DependencyCard
                            key={row.key}
                            row={row}
                            wizard={wizard}
                        />
                    ))}
                </div>
                <PagerNav
                    pager={pager}
                    labels={{
                        prev: t('dependencies.prev'),
                        next: t('dependencies.next'),
                    }}
                />
                {hiddenCount > 0 && (
                    <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setShowAll(!showAll)}
                    >
                        {showAll
                            ? t('dependencies.onlyActionable')
                            : t('dependencies.showHidden', {
                                  count: hiddenCount,
                              })}
                    </Button>
                )}
            </div>
            {!preview.report.readyToImport && (
                <ActionBar>
                    <Button
                        className="h-auto whitespace-normal"
                        disabled={busy}
                        onClick={wizard.actions.excludeBlockedRows}
                    >
                        {t('dependencies.excludeBlocked')}
                    </Button>
                </ActionBar>
            )}
        </div>
    );
}
