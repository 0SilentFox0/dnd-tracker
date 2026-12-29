import { Fragment, useLayoutEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';

import { HudButton } from '@/components/hud';
import {
    Tooltip,
    TooltipContent,
    TooltipProvider,
    TooltipTrigger,
} from '@/components/ui/tooltip';
import { spellSchoolColor } from '@/lib/constants/spells/spells';
import { ALL_SCHOOLS } from '@/lib/hooks/spells';
import {
    contrastTextColor,
    normalizeHexColor,
} from '@/lib/theme/contrast-text-color';
import { cn } from '@/lib/utils';
import { NO_SCHOOL } from '@/lib/utils/spells/group-by-school';

export function SchoolTabs({
    schools,
    active,
    countOf,
    onPick,
}: {
    schools: { name: string; color?: string | null }[];
    active: string;
    countOf: (name: string) => number;
    onPick: (name: string) => void;
}) {
    const t = useTranslations('spells.book');

    const tabs = [
        { name: ALL_SCHOOLS, label: t('allSchools'), color: '#2a2018' },
        ...schools.map((school) => ({
            name: school.name,
            label: school.name === NO_SCHOOL ? t('noSchool') : school.name,
            color: spellSchoolColor(school),
        })),
    ];

    const boxRef = useRef<HTMLDivElement | null>(null);

    const fullRef = useRef<HTMLDivElement | null>(null);

    const [compact, setCompact] = useState(false);

    useLayoutEffect(() => {
        const box = boxRef.current;

        const full = fullRef.current;

        if (!box || !full) return;

        const sync = () =>
            setCompact(full.offsetWidth > box.clientWidth + 0.5);

        sync();

        const observer = new ResizeObserver(sync);

        observer.observe(box);
        observer.observe(full);

        return () => observer.disconnect();
    }, []);

    const counted = (name: string) =>
        name === ALL_SCHOOLS ? undefined : countOf(name);

    const face = (label: string, count: number | undefined) => (
        <>
            <span className="min-w-0 truncate">{label}</span>
            {count !== undefined && (
                <span className="ml-1 font-sans text-xs">{count}</span>
            )}
        </>
    );

    return (
        <TooltipProvider>
            <div
                ref={boxRef}
                role="group"
                aria-label={t('schoolsAria')}
                data-compact={compact || undefined}
                className="spell-book-tabs relative mb-1 flex min-w-0 shrink-0 items-start gap-1.5 data-[compact]:gap-0.5"
            >
                {tabs.map((tab) => {
                    const count = counted(tab.name);

                    const current = active === tab.name;

                    const small = compact && !current && count !== undefined;

                    const name =
                        count === undefined
                            ? tab.label
                            : `${tab.label} ${count}`;

                    const backgroundColor = normalizeHexColor(tab.color);

                    const button = (
                        <HudButton
                            type="button"
                            aria-pressed={current}
                            aria-label={small ? name : undefined}
                            onClick={() => onPick(tab.name)}
                            style={{
                                backgroundColor,
                                color: contrastTextColor(backgroundColor),
                            }}
                            className={cn(
                                'sb-tab hud-sc flex items-start justify-center pt-1 text-sm font-bold whitespace-nowrap [clip-path:polygon(0_0,100%_0,100%_100%,50%_82%,0_100%)]',
                                current
                                    ? 'sb-tab-active min-w-0 px-3'
                                    : 'shrink-0 px-3',
                                compact && 'px-1.5',
                                small && 'min-w-6 px-1'
                            )}
                        >
                            {small ? (
                                <span className="font-sans text-xs">
                                    {count}
                                </span>
                            ) : (
                                face(tab.label, count)
                            )}
                        </HudButton>
                    );

                    return small ? (
                        <Tooltip key={tab.name}>
                            <TooltipTrigger asChild>{button}</TooltipTrigger>
                            <TooltipContent>{name}</TooltipContent>
                        </Tooltip>
                    ) : (
                        <Fragment key={tab.name}>{button}</Fragment>
                    );
                })}
                {/* all the names at once: tells whether they fit */}
                <div
                    aria-hidden
                    inert
                    className="pointer-events-none invisible absolute h-0 w-0 overflow-hidden"
                >
                    <div ref={fullRef} className="flex w-max gap-1.5">
                        {tabs.map((tab) => (
                            <span
                                key={tab.name}
                                className="hud-sc flex px-3 text-sm font-bold whitespace-nowrap"
                            >
                                {face(tab.label, counted(tab.name))}
                            </span>
                        ))}
                    </div>
                </div>
            </div>
        </TooltipProvider>
    );
}
