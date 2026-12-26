'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';

import { QueryState } from '@/components/common/states';
import { GRAPH_TYPE_STYLE } from '@/lib/constants/campaign/scenario-graph';
import { useScenarioIndex } from '@/lib/hooks/scenario';
import { mentionHref } from '@/lib/utils/scenario/mentions/mention-href';
import { sceneEntityGroups } from '@/lib/utils/scenario/scene-entities';

export function SceneEntities({
    campaignId,
    pageId,
}: {
    campaignId: string;
    pageId: string;
}) {
    const t = useTranslations('scenarioDesk.entities');

    const tType = useTranslations('scenario.mentionTypes');

    const query = useScenarioIndex(campaignId);

    return (
        <QueryState query={query}>
            {(index) => {
                const groups = sceneEntityGroups(index, pageId);

                if (!groups.length)
                    return <p className="sd-empty">{t('empty')}</p>;

                return groups.map(({ type, items }) => {
                    const { icon: Icon, color } = GRAPH_TYPE_STYLE[type];

                    return (
                        <section key={type} className="mb-3">
                            <h3 className="hud-label flex items-center gap-1.5">
                                <Icon
                                    className="size-3.5"
                                    style={{ color }}
                                    aria-hidden
                                />
                                {tType(type)}
                            </h3>
                            <ul>
                                {items.map((e) => (
                                    <li key={e.id} className="py-1 text-sm">
                                        {e.missing ? (
                                            <span
                                                className="line-through opacity-70"
                                                title={t('missing')}
                                            >
                                                {e.label}
                                            </span>
                                        ) : (
                                            <Link
                                                href={mentionHref(
                                                    campaignId,
                                                    type,
                                                    e.id
                                                )}
                                                target="_blank"
                                                rel="noopener"
                                                className="hover:underline"
                                            >
                                                {e.label}
                                            </Link>
                                        )}
                                    </li>
                                ))}
                            </ul>
                        </section>
                    );
                });
            }}
        </QueryState>
    );
}
