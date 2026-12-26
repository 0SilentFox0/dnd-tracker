'use client';

import { useTranslations } from 'next-intl';
import { ArrowDown, ArrowUp, Pencil, Trash2 } from 'lucide-react';

import { HudIconButton } from '@/components/hud';
import { HudPill } from '@/components/hud/page';
import { SwitchField } from '@/components/ui/switch-field';
import { useTranslator } from '@/lib/i18n/react/use-translator';
import { translateIssue } from '@/lib/i18n/translate/translate-issue';
import { cn } from '@/lib/utils';
import { describeTrigger } from '@/lib/utils/battle/plan/describe';
import { isRefIssuePath } from '@/lib/utils/battle/plan/issues';
import type { PlanTrigger } from '@/types/battle/plan';

export interface PlanTriggerCardProps {
    trigger: PlanTrigger;
    fired: number;
    names: (ref: string) => string;
    issues?: string[];
    position: { first: boolean; last: boolean };
    actions: {
        onChange: (patch: Partial<PlanTrigger>) => void;
        onEdit: () => void;
        onRemove: () => void;
        onMove: (dir: -1 | 1) => void;
    };
}

export function PlanTriggerCard({
    trigger,
    fired,
    names,
    issues = [],
    position,
    actions,
}: PlanTriggerCardProps) {
    const t = useTranslations('battlePlan');

    const tr = useTranslator();

    const invalid = issues.length > 0;

    const summary = describeTrigger(trigger, names);

    const text = (ref: Parameters<typeof translateIssue>[1]) =>
        translateIssue(tr, ref);

    return (
        <li
            data-testid="plan-trigger"
            className={cn(
                'ds-inset grid gap-2 rounded-lg p-3',
                invalid && 'border border-hud-crimson',
                !trigger.enabled && 'opacity-60'
            )}
        >
            <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                    {trigger.label && (
                        <p className="truncate font-semibold">{trigger.label}</p>
                    )}
                    <p className="text-sm text-hud-muted">
                        {text(summary.when)}
                        {' → '}
                        {summary.actions.map(text).join('; ')}
                        {' · '}
                        {text(summary.mode)}
                    </p>
                    {invalid && (
                        <p role="alert" className="text-xs text-hud-crimson-fg">
                            {issues.some(isRefIssuePath)
                                ? t('errors.invalidRef')
                                : t('editor.invalid')}
                        </p>
                    )}
                </div>
                {fired > 0 && (
                    <HudPill tone="meta">{t('firedTimes', { count: fired })}</HudPill>
                )}
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                <SwitchField
                    id={`plan-enabled-${trigger.id}`}
                    label={t('enabled')}
                    checked={trigger.enabled}
                    onCheckedChange={(enabled) => actions.onChange({ enabled })}
                />
                <SwitchField
                    id={`plan-mode-${trigger.id}`}
                    label={t('mode.auto')}
                    ariaLabel={t('editor.mode')}
                    checked={trigger.mode === 'auto'}
                    onCheckedChange={(auto) =>
                        actions.onChange({ mode: auto ? 'auto' : 'ask' })
                    }
                />
                <div className="ml-auto flex items-center gap-1">
                    <HudIconButton
                        type="button"
                        tone="muted"
                        aria-label={t('editor.moveUp')}
                        disabled={position.first}
                        onClick={() => actions.onMove(-1)}
                    >
                        <ArrowUp className="size-4" />
                    </HudIconButton>
                    <HudIconButton
                        type="button"
                        tone="muted"
                        aria-label={t('editor.moveDown')}
                        disabled={position.last}
                        onClick={() => actions.onMove(1)}
                    >
                        <ArrowDown className="size-4" />
                    </HudIconButton>
                    <HudIconButton
                        type="button"
                        tone="muted"
                        aria-label={t('editor.edit')}
                        onClick={actions.onEdit}
                    >
                        <Pencil className="size-4" />
                    </HudIconButton>
                    <HudIconButton
                        type="button"
                        tone="muted"
                        aria-label={t('editor.delete')}
                        onClick={actions.onRemove}
                    >
                        <Trash2 className="size-4" />
                    </HudIconButton>
                </div>
            </div>
        </li>
    );
}
