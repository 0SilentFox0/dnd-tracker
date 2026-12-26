'use client';

import { type ReactNode, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Info } from 'lucide-react';

import { RequirementList } from './RequirementList';

import { EntityIcon } from '@/components/common/entity/images/EntityIcon';
import { MarkdownLite } from '@/components/common/entity/MarkdownLite';
import { HudIconButton } from '@/components/hud';
import { OptionButton } from '@/components/hud/OptionButton';
import { Presence } from '@/components/ui/presence';
import { ResponsiveDialog } from '@/components/ui/responsive-dialog';
import { cn } from '@/lib/utils';
import type { Requirement } from '@/systems/d20/rules/choices/options/requirements';

interface DetailsButtonProps {
    title: string;
    text: string | (() => string);
    className?: string;
}

export function DetailsButton({ title, text, className }: DetailsButtonProps) {
    const t = useTranslations('choices');

    const [open, setOpen] = useState(false);

    return (
        <>
            <HudIconButton
                tone="muted"
                aria-label={t('picker.details')}
                onClick={(e) => {
                    e.stopPropagation();
                    setOpen(true);
                }}
                className={cn(
                    'shrink-0 rounded-sm hover:bg-hud-line/20',
                    className
                )}
            >
                <Info className="size-4" aria-hidden="true" />
            </HudIconButton>
            <Presence show={open}>
                {(o) => (
                    <ResponsiveDialog
                        hud
                        open={o}
                        onOpenChange={setOpen}
                        title={title}
                    >
                        <MarkdownLite
                            className="space-y-2 text-sm"
                            text={typeof text === 'function' ? text() : text}
                        />
                    </ResponsiveDialog>
                )}
            </Presence>
        </>
    );
}

interface ChoiceCardProps {
    control: {
        role: 'checkbox' | 'radio';
        checked: boolean;
        disabled?: boolean;
        onClick: () => void;
    };
    content: {
        title: string;
        name: string;
        icon?: string | null;
        summary: ReactNode;
        description?: string | (() => string);
        note?: string;
    };
    requirements?: {
        items?: Requirement[];
        names?: Record<string, string>;
    };
}

export function ChoiceCard({
    control,
    content,
    requirements,
}: ChoiceCardProps) {
    const { role, checked, disabled, onClick } = control;

    const { title, name, icon, summary, description, note } = content;

    return (
        <div className="relative flex flex-col">
            <OptionButton
                variant="form"
                role={role}
                checked={checked}
                disabled={disabled}
                onClick={onClick}
                className={cn(
                    'flex flex-1 flex-col items-stretch justify-start',
                    description && 'pr-9 pointer-coarse:pr-12'
                )}
                text={{
                    title: (
                        <span className="flex items-center gap-2">
                            <EntityIcon
                                src={icon}
                                name={name}
                                className="size-7 text-xs"
                            />
                            {title}
                        </span>
                    ),
                    note: (summary || note) && (
                        <>
                            {summary}
                            {note && (
                                <span className="block text-hud-danger">
                                    {note}
                                </span>
                            )}
                        </>
                    ),
                }}
            />
            {description && (
                <DetailsButton
                    title={name}
                    text={description}
                    className="absolute top-0.5 right-0.5 pointer-coarse:top-0 pointer-coarse:right-0"
                />
            )}
            <RequirementList
                items={requirements?.items}
                names={requirements?.names}
            />
        </div>
    );
}
