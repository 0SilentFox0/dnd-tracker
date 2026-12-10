'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';

import { useRulesBuilder } from './builder-context';

import { HUD_SURFACE } from '@/components/hud/surface';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { sectionLocation } from '@/lib/utils/rules/group-view';

export function RulesSaveBar() {
    const t = useTranslations('rules');

    const tc = useTranslations('common');

    const { rules, active, labelOf, hrefOf } = useRulesBuilder();

    const [open, setOpen] = useState(false);

    if (!rules.isDirty) return null;

    const busy = rules.isSaving;

    return (
        <div
            role="region"
            aria-label={t('builder.unsaved', { count: rules.dirtyKeys.length })}
            className={cn(
                HUD_SURFACE,
                'sticky bottom-3 z-20 mx-auto w-full max-w-[75rem] px-4 sm:px-6'
            )}
        >
            <div className="ds-panel space-y-3 p-3 shadow-lg">
                {open && (
                    <ul className="space-y-1.5" data-slot="rules-changes">
                        {rules.dirtyKeys.map((key) => {
                            const { group, subgroup } = sectionLocation(
                                key,
                                active
                            );

                            return (
                                <li
                                    key={key}
                                    className="flex flex-wrap items-center gap-x-3"
                                >
                                    <Link
                                        href={hrefOf(group, subgroup)}
                                        className="text-sm text-hud-ink underline-offset-2 hover:underline"
                                    >
                                        {labelOf(key)}
                                    </Link>
                                    <span className="text-xs text-hud-muted">
                                        {t(`groups.${group}`)}
                                    </span>
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="sm"
                                        className="ml-auto"
                                        onClick={() => rules.resetKey(key)}
                                    >
                                        {t('page.resetSection')}
                                    </Button>
                                </li>
                            );
                        })}
                    </ul>
                )}
                <div className="flex flex-wrap items-center gap-2">
                    <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        aria-expanded={open}
                        onClick={() => setOpen((v) => !v)}
                    >
                        {t('builder.unsaved', {
                            count: rules.dirtyKeys.length,
                        })}
                    </Button>
                    <span className="ml-auto flex gap-2">
                        <Button
                            type="button"
                            variant="outline"
                            disabled={busy}
                            onClick={rules.reset}
                        >
                            {tc('actions.cancel')}
                        </Button>
                        <Button
                            type="button"
                            disabled={busy}
                            onClick={() => void rules.save()}
                        >
                            {tc('actions.save')}
                        </Button>
                    </span>
                </div>
            </div>
        </div>
    );
}
