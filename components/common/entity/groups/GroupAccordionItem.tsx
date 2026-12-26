'use client';

import type { ComponentType, CSSProperties, ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';

import {
    ActionsMenu,
    type ActionsMenuItem,
} from '@/components/common/entity/ActionsMenu';
import {
    AccordionContent,
    AccordionItem,
    AccordionTrigger,
} from '@/components/ui/accordion';
import { cn } from '@/lib/utils';

interface GroupAccordionItemProps {
    value: string;
    header: {
        title: string;
        countLabel: string;
        icon?: ComponentType<{ className?: string }>;
        menuActions?: ActionsMenuItem[];
    };
    accent?: string;
    className?: string;
    'data-tour'?: string;
    children: ReactNode;
}

export function GroupAccordionItem({
    value,
    header,
    accent,
    className,
    'data-tour': dataTour,
    children,
}: GroupAccordionItemProps) {
    const { title, countLabel, icon: Icon, menuActions } = header;

    return (
        <AccordionItem
            value={value}
            className={cn(
                'group/plate relative rounded-xl border border-hud-accent/30 bg-hud-panel',
                className
            )}
            style={
                accent
                    ? ({
                          '--plate-accent': accent,
                          backgroundImage:
                              'radial-gradient(120% 160% at 0% 0%, color-mix(in srgb, var(--plate-accent) 22%, transparent), transparent 55%)',
                      } as CSSProperties)
                    : undefined
            }
        >
            <div className="relative">
                <AccordionTrigger
                    className="gap-3 px-4 py-4 sm:px-6 [&>svg]:hidden"
                    data-tour={dataTour}
                >
                    <div className="flex w-full items-center gap-4 text-left">
                        <span
                            aria-hidden
                            style={accent ? { borderColor: accent } : undefined}
                            className="hud-sc flex size-12 shrink-0 items-center justify-center rounded-full border-2 border-hud-accent/60 bg-hud-field/70 text-xl text-hud-ink shadow-[inset_0_0_0.75rem_var(--color-hud-field)]"
                        >
                            {Icon ? (
                                <Icon className="size-6 text-hud-muted" />
                            ) : (
                                [...title][0]?.toUpperCase()
                            )}
                        </span>
                        <div className="min-w-0 flex-1">
                            <h3 className="hud-sc truncate text-2xl text-hud-ink">
                                {title}
                            </h3>
                            <p className="mt-0.5 text-sm text-hud-muted">
                                {countLabel}
                            </p>
                        </div>
                        <span
                            aria-hidden
                            className={cn(
                                'mr-10 flex size-8 shrink-0 items-center justify-center rounded-full border border-hud-accent/40 text-hud-accent-fg transition-transform',
                                menuActions ? 'mr-12' : 'mr-0',
                                'group-data-[state=open]/plate:rotate-180'
                            )}
                        >
                            <ChevronDown className="size-4" />
                        </span>
                    </div>
                </AccordionTrigger>
                {menuActions && (
                    <div
                        className="absolute top-1/2 right-4 z-10 -translate-y-1/2 sm:right-6"
                        onClick={(e) => e.stopPropagation()}
                        onMouseDown={(e) => e.stopPropagation()}
                    >
                        <ActionsMenu
                            actions={menuActions}
                            iconClassName="h-5 w-5 sm:h-6 sm:w-6"
                            stopPropagation
                        />
                    </div>
                )}
            </div>
            <AccordionContent>
                <div
                    aria-hidden
                    className="mx-4 mb-3 flex items-center gap-2 sm:mx-6"
                >
                    <span className="h-px flex-1 bg-gradient-to-r from-hud-accent/50 to-transparent" />
                    <span className="size-1.5 rotate-45 bg-hud-accent/70" />
                    <span className="h-px flex-1 bg-gradient-to-l from-hud-accent/50 to-transparent" />
                </div>
                {children}
            </AccordionContent>
        </AccordionItem>
    );
}
