'use client';

import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { TriangleAlert } from 'lucide-react';

import { useConflictText } from './ConflictNotes';
import { useIssueText } from './use-issue-text';

import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import type { useCustomMechanics } from '@/lib/hooks/mechanics';
import { cn } from '@/lib/utils';
import type { CustomMechanic } from '@/lib/utils/rules/mechanics/custom-mechanics';

export function MechanicRow({
    mechanic,
    mechanics,
    children,
}: {
    mechanic: CustomMechanic;
    mechanics: ReturnType<typeof useCustomMechanics>;
    /** Row tools after the name */
    children?: ReactNode;
}) {
    const t = useTranslations('rules.customMechanics');

    const { selected, conflicts, issuesOf, nameOf, actions } = mechanics;

    const conflictText = useConflictText();

    const issueText = useIssueText();

    const name = nameOf(mechanic) || t('newName');

    const issues = issuesOf(mechanic);

    const warning = conflicts
        .filter((c) => c.mechanicIds.includes(mechanic.id))
        .map(conflictText)
        .join('. ');

    const current = mechanic.id === selected?.id;

    return (
        <li className="flex items-center gap-1">
            <Switch
                aria-label={t('enabledAria', { name })}
                checked={mechanic.enabled}
                onCheckedChange={() => actions.toggle(mechanic)}
                className="mr-2"
            />
            <Button
                type="button"
                variant="ghost"
                aria-current={current ? 'true' : undefined}
                onClick={() => actions.select(mechanic.id)}
                className={cn(
                    'min-w-0 flex-1 justify-start gap-2 border border-transparent',
                    current && 'border-hud-accent/45 bg-hud-accent/10',
                    !mechanic.enabled && 'text-hud-muted'
                )}
            >
                <span className="truncate">{name}</span>
                {issues.length > 0 && (
                    <TriangleAlert
                        role="img"
                        aria-label={issueText(issues)}
                        className="size-4 shrink-0 text-hud-danger"
                    />
                )}
                {warning && (
                    <TriangleAlert
                        role="img"
                        aria-label={warning}
                        className="size-4 shrink-0 text-hud-accent-fg"
                    />
                )}
            </Button>
            {children}
        </li>
    );
}
