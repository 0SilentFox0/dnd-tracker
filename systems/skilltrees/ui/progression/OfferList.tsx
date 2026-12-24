import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { OfferCard } from './OfferCard';

import { Button } from '@/components/ui/button';
import type { ProgressionNode } from '@/systems/skilltrees/rules/tree';
import type { CharacterProgressionDto } from '@/systems/skilltrees/rules/progression/dto';

export function OfferList({
    offers,
    dto,
    filter,
    onClearFilter,
    onSelect,
}: {
    offers: ProgressionNode[];
    dto: CharacterProgressionDto;
    filter: { label: string; match: (n: ProgressionNode) => boolean } | null;
    onClearFilter: () => void;
    onSelect: (node: ProgressionNode) => void;
}) {
    const t = useTranslations('skillTree.offers');

    const [expanded, setExpanded] = useState(false);

    const list = filter ? offers.filter(filter.match) : offers;

    const shown = expanded || filter ? list : list.slice(0, 3);

    return (
        <section id="progression-offers" className="pb-2">
            <h3 className="hud-sc mx-4 mt-3.5 mb-1.5 text-sm tracking-[.12em] text-hud-muted uppercase">
                {t('heading')}
            </h3>
            {filter && (
                <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={onClearFilter}
                    className="mx-4 mb-2 h-auto rounded-full border border-[#4a4036] px-3 py-1 text-xs text-hud-text"
                >
                    {filter.label} ✕
                </Button>
            )}
            <ul
                aria-label={t('listLabel')}
                className="flex flex-col gap-2 px-4"
            >
                {shown.map((node, i) => (
                    <OfferCard
                        key={node.nodeId}
                        node={node}
                        dto={dto}
                        top={i === 0 && !filter}
                        onSelect={onSelect}
                    />
                ))}
            </ul>
            {!filter && !expanded && list.length > 3 && (
                <Button
                    type="button"
                    variant="link"
                    size="sm"
                    onClick={() => setExpanded(true)}
                    className="mx-4 mt-2 h-auto p-0 text-xs text-hud-muted"
                >
                    {t('more', { count: list.length - 3 })} ▾
                </Button>
            )}
        </section>
    );
}
