'use client';

import { type ReactNode, useState } from 'react';
import { useTranslations } from 'next-intl';

import { EntityIcon } from '@/components/common/entity/images/EntityIcon';
import { HudPill } from '@/components/hud/page';
import { Disclosure } from '@/components/ui/disclosure';
import {
    chosenSubclassId,
    pathSummary,
} from '@/systems/d20/rules/classes/path';
import type { ClassProgression } from '@/systems/d20/rules/classes/types';

interface ClassSectionProps {
    progression: ClassProgression;
    defaultOpen: boolean;
    children: ReactNode;
}

export function ClassSection({
    progression,
    defaultOpen,
    children,
}: ClassSectionProps) {
    const t = useTranslations('characterProfile.path');

    const [open, setOpen] = useState(defaultOpen);

    const [seenDefault, setSeenDefault] = useState(defaultOpen);

    if (seenDefault !== defaultOpen) {
        setSeenDefault(defaultOpen);

        if (defaultOpen) setOpen(true);
    }

    const { level, open: openPicks } = pathSummary(progression);

    const chosen = chosenSubclassId(progression);

    const chosenSubclass = progression.subclasses.find((s) => s.id === chosen);

    const subclass = chosenSubclass?.name;

    return (
        <section className="ds-panel rounded-xl p-4 sm:p-5">
            <Disclosure
                open={open}
                headingLevel={3}
                onOpenChange={setOpen}
                className="space-y-2 border-b-0"
                triggerClassName="hud-title flex-wrap items-center gap-3 text-xl"
                summary={
                    <>
                        <EntityIcon
                            src={progression.icon}
                            name={progression.className}
                            size={40}
                            className="size-10 rounded-lg text-base"
                        />
                        <span>{progression.className}</span>
                        {level !== null ? (
                            <span className="font-body text-base text-hud-muted">
                                {t('sectionLevel', { level })}
                            </span>
                        ) : null}
                        {subclass ? (
                            <span className="font-body inline-flex items-center gap-1.5 text-base text-hud-muted">
                                <EntityIcon
                                    src={chosenSubclass?.icon}
                                    name={subclass}
                                    className="size-5 text-xs"
                                />
                                {t('sectionSubclass', { subclass })}
                            </span>
                        ) : null}
                        {openPicks > 0 ? (
                            <HudPill tone="accent">
                                {t('summaryOpen', { count: openPicks })}
                            </HudPill>
                        ) : null}
                    </>
                }
            >
                <div className="mt-4 space-y-3">{children}</div>
            </Disclosure>
        </section>
    );
}
