'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { RotateCcw, TriangleAlert } from 'lucide-react';

import { useRulesBuilder } from './builder-context';

import { ART_FRAME_CLASS, ART_TITLE_CLASS } from '@/components/hud/art-card-classes';
import { HudPill } from '@/components/hud/page';
import { Button } from '@/components/ui/button';
import { SaveButton } from '@/components/ui/save-button';
import { useSaveStatus } from '@/lib/hooks/common';
import { cn } from '@/lib/utils';
import { sectionLocation } from '@/lib/utils/rules/builder/group-view';

function UnsavedStatus() {
    const t = useTranslations('rulesBuilder');

    const { rules } = useRulesBuilder();

    return (
        <span
            role="status"
            className="flex items-center gap-2 text-hud-ink"
            data-slot="rules-unsaved"
        >
            <TriangleAlert
                aria-hidden
                className="size-5 shrink-0 text-hud-accent-fg"
            />
            {t('builder.unsaved', { count: rules.dirtyKeys.length })}
        </span>
    );
}

/** Discard + Save; disabled while the draft is clean */
export function RulesSaveActions({
    status,
    saveStatus: external,
}: {
    status?: boolean;
    saveStatus?: ReturnType<typeof useSaveStatus>;
}) {
    const t = useTranslations('rulesBuilder');

    const { rules } = useRulesBuilder();

    const own = useSaveStatus();

    const saveStatus = external ?? own;

    const idle = !rules.isDirty || rules.isSaving;

    return (
        <div className="flex flex-wrap items-center justify-end gap-x-4 gap-y-2">
            {status && rules.isDirty && <UnsavedStatus />}
            <span className="flex gap-2">
                <Button
                    type="button"
                    variant="outline"
                    disabled={idle}
                    onClick={rules.reset}
                >
                    <RotateCcw aria-hidden />
                    {t('builder.discard')}
                </Button>
                <SaveButton
                    type="button"
                    status={saveStatus.status}
                    dirty={rules.isDirty}
                    disabled={rules.isInvalid || rules.isSaving}
                    onClick={() => void saveStatus.track(rules.save)}
                />
            </span>
        </div>
    );
}

/** Dashboard strip: shown with unsaved changes and during the saved flash */
export function RulesUnsavedStrip() {
    const { rules } = useRulesBuilder();

    const saveStatus = useSaveStatus();

    if (!rules.isDirty && saveStatus.status === 'idle') return null;

    return (
        <div
            className={cn(
                ART_FRAME_CLASS,
                'flex flex-wrap items-center justify-between gap-3 px-4 py-2.5'
            )}
        >
            {rules.isDirty ? <UnsavedStatus /> : <span />}
            <RulesSaveActions saveStatus={saveStatus} />
        </div>
    );
}

export function ChangesOverview() {
    const t = useTranslations('rulesBuilder');

    const { rules, active, labelOf, hrefOf } = useRulesBuilder();

    if (!rules.isDirty) return null;

    return (
        <section
            className={cn(ART_FRAME_CLASS, 'space-y-2 p-3')}
            data-slot="rules-changes"
        >
            <h2 className="flex items-center justify-between gap-2">
                <span className={cn(ART_TITLE_CLASS, 'text-lg')}>
                    {t('page.changes')}
                </span>
                <HudPill tone="accent">{rules.dirtyKeys.length}</HudPill>
            </h2>
            <ul className="divide-y divide-hud-edge">
                {rules.dirtyKeys.map((key) => {
                    const { group, subgroup } = sectionLocation(key, active);

                    return (
                        <li
                            key={key}
                            className="flex items-center gap-2 py-1.5"
                        >
                            <Link
                                href={hrefOf(group, subgroup)}
                                className="min-w-0 flex-1 text-base"
                            >
                                <span className="block truncate text-hud-ink">
                                    {labelOf(key)}
                                </span>
                                <span className="block truncate text-sm text-hud-muted">
                                    {t(`groups.${group}`)}
                                </span>
                            </Link>
                            <Button
                                type="button"
                                variant="ghost"
                                size="icon-sm"
                                aria-label={t('page.resetSection')}
                                title={t('page.resetSection')}
                                onClick={() => rules.resetKey(key)}
                            >
                                <RotateCcw aria-hidden />
                            </Button>
                        </li>
                    );
                })}
            </ul>
        </section>
    );
}
