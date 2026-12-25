import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';

import { Bone } from './Bone';
import { RoutePending } from './RoutePending';

import { HudFormPage } from '@/components/hud/form';
import { cn } from '@/lib/utils';

function FieldsSkeleton({ fields }: { fields: number }) {
    return (
        <section className="space-y-4">
            <Bone className="h-6 w-40" />
            <div className="ds-fields">
                {Array.from({ length: fields }, (_, i) => (
                    <div
                        key={i}
                        data-slot="skeleton-form-field"
                        className="space-y-1.5"
                    >
                        <Bone className="h-4 w-24" />
                        <Bone className="h-10 w-full" />
                    </div>
                ))}
            </div>
        </section>
    );
}

function PanelSkeleton({
    sections,
    fields,
}: {
    sections: number;
    fields: number;
}) {
    return (
        <div className="hud-form-panel space-y-4 py-1">
            {Array.from({ length: sections }, (_, i) => (
                <FieldsSkeleton key={i} fields={fields} />
            ))}
        </div>
    );
}

function TabBones({ tabs, className }: { tabs: number; className?: string }) {
    return Array.from({ length: tabs }, (_, i) => (
        <Bone
            key={i}
            slot="skeleton-form-tab"
            className={cn('h-10 w-28 shrink-0', className)}
        />
    ));
}

/** Same frame as `HudFormPage` + `HudForm`: head, tab rail or bar, field panel, optional preview aside and actions */
export function FormPageSkeleton({
    tabs = 5,
    shape = {},
    chrome = {},
    actions = 1,
    panel = {},
    intro,
    className,
}: {
    tabs?: number;
    shape?: {
        layout?: 'rail' | 'tabs';
        width?: 'wide' | 'narrow';
        stretchTabs?: boolean;
    };
    chrome?: {
        back?: boolean;
        side?: boolean;
        lead?: boolean;
        actionsInHead?: boolean;
    };
    actions?: number;
    panel?: { sections?: number; fields?: number };
    intro?: ReactNode;
    className?: string;
}) {
    const { layout = 'rail', width = 'wide', stretchTabs = false } = shape;

    const {
        back = false,
        side = false,
        lead = false,
        actionsInHead = false,
    } = chrome;

    const { sections = 2, fields = 6 } = panel;

    const t = useTranslations('common.loading');

    const wide = width === 'wide';

    const tabBones = (
        <TabBones
            tabs={tabs}
            className={cn(
                layout === 'rail' && 'xl:w-full',
                stretchTabs && 'sm:w-auto sm:flex-1'
            )}
        />
    );

    return (
        <div role="status" aria-busy="true" aria-label={t('form')}>
            <RoutePending />
            <HudFormPage
                width={width}
                className={className}
                options={{ flat: true, sidePreview: false, actionsInHead }}
                header={{
                    title: <Bone className="h-8 w-56" />,
                    back: back
                        ? { href: '#', label: <Bone className="h-4 w-24" /> }
                        : undefined,
                    lead:
                        wide && lead ? (
                            <Bone className="aspect-square w-full rounded-xl" />
                        ) : undefined,
                }}
                actions={
                    <>
                        {Array.from({ length: actions }, (_, i) => (
                            <Bone
                                key={i}
                                slot="skeleton-form-action"
                                className="h-9 w-28"
                            />
                        ))}
                    </>
                }
                side={
                    wide && side ? (
                        <div
                            data-slot="skeleton-form-side"
                            className="ds-panel space-y-3 rounded-xl p-3"
                        >
                            <Bone className="h-5 w-32" />
                            <Bone className="aspect-[4/3] w-full" />
                            <Bone className="h-4 w-full" />
                            <Bone className="h-4 w-2/3" />
                        </div>
                    ) : undefined
                }
            >
                {intro}
                {layout === 'rail' ? (
                    <form data-layout="rail" aria-hidden>
                        <div data-slot="hud-tabs">
                            <div
                                data-slot="hud-tabs-list"
                                data-rail-from="xl"
                                className="hud-scroll-x flex w-full gap-1 overflow-x-auto p-1.5 xl:sticky xl:top-[calc(var(--shell-header-h)+64px)] xl:flex-col xl:gap-0.5 xl:self-start xl:overflow-visible xl:p-0"
                            >
                                {tabBones}
                            </div>
                            <div data-slot="hud-tabs-panels">
                                <PanelSkeleton
                                    sections={sections}
                                    fields={fields}
                                />
                            </div>
                        </div>
                    </form>
                ) : (
                    <div>
                        <div className="flex w-full gap-1 overflow-x-auto border-b border-hud-rule p-1.5">
                            {tabBones}
                        </div>
                        <div className="px-4 py-3 [.hud-form-wide_&]:max-sm:px-0">
                            <PanelSkeleton
                                sections={sections}
                                fields={fields}
                            />
                        </div>
                    </div>
                )}
            </HudFormPage>
        </div>
    );
}
