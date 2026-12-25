'use client';

import { type ReactNode, useMemo } from 'react';
import { useTranslations } from 'next-intl';
import { ChevronRight } from 'lucide-react';

import {
    FLOW_BORDER,
    FLOW_NEUTRAL,
    FLOW_TEXT,
    type FlowPart,
} from './flow-part';

import { HudButton } from '@/components/hud';
import { useSegmentText } from '@/lib/hooks/abilities/text';
import { cn } from '@/lib/utils';
import {
    type AbilityFlowSummary,
    type Segment,
    segmentsDealDamage,
} from '@/lib/utils/abilities/segments';

interface AbilityFlowProps {
    summary: AbilityFlowSummary;
    variant: 'editor' | 'card';
    onChipClick?: (part: FlowPart) => void;
    sectionId?: (part: FlowPart) => string;
    as?: 'div' | 'span';
    palette?: 'default' | 'page';
}

export function AbilityFlow({
    summary,
    variant,
    onChipClick,
    sectionId,
    as: Root = 'div',
    palette = 'default',
}: AbilityFlowProps) {
    const t = useTranslations('abilities.flow');

    const text = useSegmentText();

    const compact = variant === 'card';

    const chip = (
        part: FlowPart,
        key: string,
        body: string,
        neutral: boolean
    ): ReactNode => {
        const tone = neutral ? FLOW_NEUTRAL : null;

        const colorPart: FlowPart =
            palette === 'page' && part === 'if' ? 'when' : part;

        const className = cn(
            'inline-flex min-w-0 items-baseline gap-1.5 rounded-lg border bg-hud-field/60 px-2 py-0.5 text-left',
            compact ? 'text-xs' : 'text-sm',
            tone?.border ?? FLOW_BORDER[colorPart],
            tone?.text ?? FLOW_TEXT[colorPart]
        );

        const content = (
            <>
                <span className="hud-sc shrink-0 text-xs tracking-wide uppercase">
                    {t(part)}
                </span>
                <span className="min-w-0 text-hud-bone">{body}</span>
            </>
        );

        return onChipClick ? (
            <HudButton
                key={key}
                type="button"
                data-part={part}
                aria-controls={sectionId?.(part)}
                className={cn(className, 'cursor-pointer hover:brightness-125')}
                onClick={() => onChipClick(part)}
            >
                {content}
            </HudButton>
        ) : (
            <span key={key} data-part={part} className={className}>
                {content}
            </span>
        );
    };

    const chips = useMemo(() => {
        const one = (segs: Segment[]) => (segs.length ? [segs] : []);

        const groups: { part: FlowPart; items: Segment[][] }[] = [
            { part: 'when', items: one(summary.when) },
            { part: 'if', items: one(summary.if) },
            { part: 'then', items: summary.then },
            { part: 'limits', items: one(summary.limits) },
        ];

        return groups
            .filter((g) => g.items.length)
            .map((g) => ({
                part: g.part,
                bodies: g.items.map((segs) => ({
                    body: text.segments(segs),
                    neutral:
                        palette === 'page' &&
                        g.part === 'then' &&
                        !segmentsDealDamage(segs),
                })),
            }));
    }, [summary, text, palette]);

    const nodes = chips.flatMap((g, i) => [
        ...(i > 0
            ? [
                  <ChevronRight
                      key={`arrow-${g.part}`}
                      aria-hidden
                      className="hidden size-3 shrink-0 self-center text-hud-muted sm:block"
                  />,
              ]
            : []),
        ...g.bodies.map((b, j) =>
            chip(g.part, `${g.part}-${j}`, b.body, b.neutral)
        ),
    ]);

    return (
        <Root className="flex flex-col items-start gap-1 sm:flex-row sm:flex-wrap sm:items-center">
            {nodes}
        </Root>
    );
}

export function AbilityFlowList({ lines }: { lines: AbilityFlowSummary[] }) {
    if (!lines.length)
        return <p className="text-xs text-muted-foreground">—</p>;

    return (
        <ul className="space-y-1.5">
            {lines.map((line, i) => (
                <li key={i}>
                    <AbilityFlow summary={line} variant="card" />
                </li>
            ))}
        </ul>
    );
}
