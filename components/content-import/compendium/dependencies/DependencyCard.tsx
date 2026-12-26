'use client';

import { DependencyRef } from './DependencyRef';

import { HudPill } from '@/components/hud/page';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Disclosure } from '@/components/ui/disclosure';
import { Label } from '@/components/ui/label';
import type { CompendiumImportController } from '@/lib/hooks/compendium-import';
import { useTranslator } from '@/lib/i18n/react/use-translator';
import {
    type CompendiumRef,
    withOverwrite,
} from '@/lib/utils/compendium-import/bindings';
import { kindLabel, summaryLines } from '@/lib/utils/compendium-import/labels';
import type { CompendiumGraphRow } from '@/types/content/compendium-import';

export function DependencyCard({
    row,
    wizard,
}: {
    row: CompendiumGraphRow;
    wizard: CompendiumImportController;
}) {
    const t = useTranslator('compendium');

    const { options } = wizard.state;

    const { applyOptions, excludeRow } = wizard.actions;

    const refBlock = (ref: CompendiumRef) => (
        <DependencyRef key={ref.key} dependency={ref} wizard={wizard} />
    );

    return (
        <div className="flex min-w-0 flex-col gap-2 rounded-lg bg-hud-panel p-3 break-words shadow-[inset_0_0_0_1px_var(--color-hud-edge)]">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <strong className="hud-sc min-w-0 text-base text-hud-ink">
                    {row.name}
                </strong>
                <span className="text-xs text-hud-muted">
                    {kindLabel(t, row.kind)}
                </span>
                {row.refs.some((ref) => ref.unresolved) ? (
                    <HudPill tone="accent">
                        {t('dependencies.needsBinding')}
                    </HudPill>
                ) : (
                    <HudPill tone="meta">
                        {t(
                            row.refs.length > 0
                                ? 'dependencies.matched'
                                : 'dependencies.noRefs'
                        )}
                    </HudPill>
                )}
            </div>
            {row.refs.filter((ref) => ref.unresolved).map(refBlock)}
            <div className="mt-auto">
                <Disclosure
                    summary={
                        <span className="text-xs text-hud-muted">
                            {t('dependencies.more')}
                        </span>
                    }
                >
                    <div className="mt-2 space-y-2">
                        {summaryLines(t, row.summary).map((line) => (
                            <p className="text-xs text-hud-muted" key={line}>
                                {line}
                            </p>
                        ))}
                        {row.refs
                            .filter((ref) => !ref.unresolved)
                            .map(refBlock)}
                        <Label
                            variant="plain"
                            className="flex items-start gap-2"
                        >
                            <Checkbox
                                className="mt-0.5 h-4 w-4 shrink-0 accent-hud-accent"
                                checked={
                                    options.overwriteKeys?.includes(row.key) ??
                                    false
                                }
                                onCheckedChange={(v) =>
                                    applyOptions(
                                        withOverwrite(
                                            options,
                                            row.key,
                                            v === true
                                        )
                                    )
                                }
                            />{' '}
                            {t('dependencies.overwrite')}
                        </Label>
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={() => excludeRow(row.key)}
                        >
                            {t('dependencies.exclude')}
                        </Button>
                    </div>
                </Disclosure>
            </div>
        </div>
    );
}
