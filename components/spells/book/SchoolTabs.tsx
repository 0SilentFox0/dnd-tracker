import { useTranslations } from 'next-intl';
import { Layers } from 'lucide-react';

import { HudButton } from '@/components/hud';
import {
    Tooltip,
    TooltipContent,
    TooltipProvider,
    TooltipTrigger,
} from '@/components/ui/tooltip';
import { spellSchoolColor } from '@/lib/constants/spells/spells';
import { ALL_SCHOOLS, useSchoolTabsLayout } from '@/lib/hooks/spells';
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

    const { boxRef, probeRef, layout } = useSchoolTabsLayout();

    const compact = layout === 'compact';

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
                data-layout={layout}
                className="spell-book-tabs relative mb-1 flex min-w-0 shrink-0 items-start gap-x-1.5 gap-y-0.5"
            >
                {tabs.map((tab) => {
                    const count = counted(tab.name);

                    const current = active === tab.name;

                    const name =
                        count === undefined
                            ? tab.label
                            : `${tab.label} ${count}`;

                    const backgroundColor = normalizeHexColor(tab.color);

                    return (
                        <Tooltip key={tab.name}>
                            <TooltipTrigger asChild>
                                <HudButton
                                    type="button"
                                    aria-pressed={current}
                                    aria-label={compact ? name : undefined}
                                    onClick={() => onPick(tab.name)}
                                    style={{
                                        backgroundColor,
                                        color: contrastTextColor(
                                            backgroundColor
                                        ),
                                    }}
                                    className={cn(
                                        'sb-tab hud-sc flex items-start justify-center px-3 pt-1 text-sm font-bold whitespace-nowrap [clip-path:polygon(0_0,100%_0,100%_100%,50%_82%,0_100%)]',
                                        current
                                            ? 'sb-tab-active min-w-0'
                                            : 'shrink-0',
                                        compact && 'min-w-0 flex-1 px-0.5'
                                    )}
                                >
                                    {!compact ? (
                                        face(tab.label, count)
                                    ) : count === undefined ? (
                                        <Layers
                                            aria-hidden
                                            className="size-4"
                                        />
                                    ) : (
                                        <span className="font-sans text-xs">
                                            {count}
                                        </span>
                                    )}
                                </HudButton>
                            </TooltipTrigger>
                            {compact && <TooltipContent>{name}</TooltipContent>}
                        </Tooltip>
                    );
                })}
                {/* all the names at once: tells how many rows they take */}
                <div
                    aria-hidden
                    inert
                    className="pointer-events-none invisible absolute inset-x-0 top-0 h-0 overflow-hidden"
                >
                    <div ref={probeRef} className="flex flex-wrap gap-x-1.5">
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
