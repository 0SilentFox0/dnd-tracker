'use client';

import { useTranslations } from 'next-intl';
import { List } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { MENTION_TYPES } from '@/lib/constants/campaign/scenario';
import { GRAPH_TYPE_STYLE } from '@/lib/constants/campaign/scenario-graph';
import type { GraphFilters } from '@/lib/utils/scenario/graph/types';
import type { MentionType } from '@/types/campaign/scenario';

export interface GraphToolbarProps {
    data: {
        filters: GraphFilters;
        counts: Partial<Record<MentionType, number>>;
        showSequence: boolean;
        timeline: boolean;
        listOpen: boolean;
        query: string;
        matches: { current: number; total: number };
    };
    actions: {
        onFilters: (patch: Partial<GraphFilters>) => void;
        onShowSequence: (show: boolean) => void;
        onTimeline: (on: boolean) => void;
        onToggleList: () => void;
        onQuery: (q: string) => void;
        onNextMatch: () => void;
    };
}

const checkClass = 'flex items-center gap-1.5 text-sm';

export function GraphToolbar({ data, actions }: GraphToolbarProps) {
    const {
        filters,
        counts,
        showSequence,
        timeline,
        listOpen,
        query,
        matches,
    } = data;

    const {
        onFilters,
        onShowSequence,
        onTimeline,
        onToggleList,
        onQuery,
        onNextMatch,
    } = actions;

    const t = useTranslations('scenarioGraph.toolbar');

    const tType = useTranslations('scenario.mentionTypes');

    const toggleType = (type: MentionType) => {
        const types = new Set(filters.types);

        if (types.has(type)) types.delete(type);
        else types.add(type);

        onFilters({ types });
    };

    return (
        <div
            className="flex flex-wrap items-center gap-x-3 gap-y-1.5"
            role="group"
            aria-label={t('filters')}
        >
            <Button
                size="sm"
                variant="outline"
                aria-pressed={listOpen}
                onClick={onToggleList}
            >
                <List aria-hidden />
                {t('list')}
            </Button>
            <div className="flex items-center gap-2">
                <Input
                    type="search"
                    role="searchbox"
                    aria-label={t('search')}
                    placeholder={t('searchPlaceholder')}
                    value={query}
                    className="h-8 w-48"
                    onChange={(e) => onQuery(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && onNextMatch()}
                />
                {query.trim() ? (
                    <span className="text-sm text-muted-foreground">
                        {t('matches', matches)}
                    </span>
                ) : null}
            </div>
            <fieldset className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <legend className="sr-only">{t('types')}</legend>
                {MENTION_TYPES.map((type) => {
                    const Icon = GRAPH_TYPE_STYLE[type].icon;

                    return (
                        <Label
                            variant="plain"
                            key={type}
                            className={checkClass}
                        >
                            <Checkbox
                                checked={filters.types.has(type)}
                                onCheckedChange={() => toggleType(type)}
                            />
                            <Icon
                                className="size-[18px]"
                                style={{ color: GRAPH_TYPE_STYLE[type].color }}
                                aria-hidden
                            />
                            {tType(type)} ({counts[type] ?? 0})
                        </Label>
                    );
                })}
            </fieldset>
            <Label variant="plain" className={checkClass}>
                <Checkbox
                    checked={timeline}
                    onCheckedChange={(v) => onTimeline(v === true)}
                />
                {t('timeline')}
            </Label>
            <Label variant="plain" className={checkClass}>
                <Checkbox
                    checked={showSequence}
                    onCheckedChange={(v) => onShowSequence(v === true)}
                />
                {t('showSequence')}
            </Label>
            <Label variant="plain" className={checkClass}>
                <Checkbox
                    checked={filters.onlyMissing}
                    onCheckedChange={(v) =>
                        onFilters({ onlyMissing: v === true })
                    }
                />
                {t('onlyMissing')}
            </Label>
            <Label variant="plain" className={checkClass}>
                <Checkbox
                    checked={filters.showLeaves}
                    onCheckedChange={(v) =>
                        onFilters({ showLeaves: v === true })
                    }
                />
                {t('showLeaves')}
            </Label>
            <Label variant="plain" className={checkClass}>
                <Checkbox
                    checked={filters.showAll}
                    onCheckedChange={(v) => onFilters({ showAll: v === true })}
                />
                {t('showAll')}
            </Label>
        </div>
    );
}
