'use client';

import { useTranslations } from 'next-intl';
import { ClipboardList } from 'lucide-react';

import { HudButton } from '@/components/hud';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { usePlanPendingQueue } from '@/lib/hooks/battles';
import { translateIssue } from '@/lib/i18n/translate-issue';
import { useTranslator } from '@/lib/i18n/use-translator';

export function PlanPendingCard({
    campaignId,
    battleId,
}: {
    campaignId: string;
    battleId: string;
}) {
    const t = useTranslations('battlePlan.pending');

    const tr = useTranslator();

    const { current, isPending, toggle, apply, skip, postpone } =
        usePlanPendingQueue(campaignId, battleId);

    if (!current) return null;

    const { trigger, summary, checked } = current;

    const text = (ref: Parameters<typeof translateIssue>[1]) =>
        translateIssue(tr, ref);

    return (
        <div
            role="alert"
            data-testid="plan-pending-card"
            className="fixed inset-x-4 bottom-24 z-50 mx-auto flex max-w-md animate-[hud-fade_.2s] flex-col gap-2 border border-hud-line bg-hud-surface/95 p-3 text-sm text-hud-text"
        >
            <div className="flex items-start gap-2.5">
                <ClipboardList className="mt-0.5 size-4 shrink-0 text-hud-accent" />
                <div className="min-w-0 flex-1">
                    <p className="hud-sc font-semibold">{t('title')}</p>
                    <p className="font-semibold">
                        {trigger.label || text(summary.when)}
                    </p>
                    <p className="text-hud-muted">
                        {t('reason', { label: text(summary.when) })}
                    </p>
                </div>
            </div>
            <ul className="grid gap-1.5">
                {summary.actions.map((action, i) => (
                    <li key={i} className="flex items-center gap-2">
                        <Checkbox
                            id={`plan-pending-${current.item.id}-${i}`}
                            checked={checked[i]}
                            disabled={isPending}
                            onCheckedChange={() => toggle(i)}
                        />
                        <Label
                            variant="plain"
                            htmlFor={`plan-pending-${current.item.id}-${i}`}
                            className="min-w-0 flex-1"
                        >
                            {text(action)}
                        </Label>
                    </li>
                ))}
            </ul>
            <div className="flex flex-wrap justify-end gap-2">
                <HudButton
                    type="button"
                    disabled={isPending}
                    onClick={postpone}
                    className="h-8 px-2.5 text-hud-muted hover:text-hud-ink"
                >
                    {t('later')}
                </HudButton>
                <HudButton
                    type="button"
                    disabled={isPending}
                    onClick={skip}
                    className="h-8 border border-hud-line px-2.5 text-hud-ink hover:bg-hud-panel-2 disabled:opacity-50"
                >
                    {t('skip')}
                </HudButton>
                <HudButton
                    type="button"
                    disabled={isPending}
                    onClick={apply}
                    className="h-8 border border-hud-accent px-2.5 text-hud-ink hover:bg-hud-panel-2 disabled:opacity-50"
                >
                    {t('apply')}
                </HudButton>
            </div>
        </div>
    );
}
