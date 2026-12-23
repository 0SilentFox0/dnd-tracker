'use client';

import { useMemo } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { ChevronLeft, Plus } from 'lucide-react';

import { SectionIcon } from '../chips/SectionIcon';
import { SceneCard, useSceneThumb } from './SceneCard';

import { HudButton } from '@/components/hud';
import { useActiveSection, useScenarioPages } from '@/lib/hooks/scenario';
import { DEFAULT_SCENE_THUMB,sceneCover } from '@/lib/utils/scenario/cover';
import { groupIndex } from '@/lib/utils/scenario/index-groups';
import { sceneOrderOf, sectionNumber } from '@/lib/utils/scenario/numbering';
import { type PlayedLookup, sectionDone } from '@/lib/utils/scenario/reveal';
import { sectionIcon } from '@/lib/utils/scenario/section-icon';
import { scrollToSection } from '@/lib/utils/scenario/section-scroll';
import type { ScenarioPage } from '@/types/scenario';

type Props = {
    campaignId: string;
    current: ScenarioPage;
    mode: 'read' | 'edit';
    onPick: (sectionId: string) => void;
    played?: PlayedLookup;
    onAddSection?: () => void;
};

function Sections({
    current,
    order,
    mode,
    onPick,
    played,
    onAddSection,
}: Props & { order: number | null }) {
    const t = useTranslations('scenarioDesk');

    const { sections } = current.content;

    const active = useActiveSection(sections.map((s) => s.id));

    return (
        <>
            <nav aria-label={t('sections.nav')}>
                <ul className="sd-secs">
                    {sections.map((s, i) => {
                        const done = sectionDone(s, current.kind === 'hero', played).done;

                        return (
                            <li key={s.id}>
                                <a
                                    href={`#sec-${s.id}`}
                                    data-sec={s.id}
                                    data-done={done || undefined}
                                    aria-current={active === s.id ? 'location' : undefined}
                                    className="sd-sec"
                                    onClick={(e) => {
                                        e.preventDefault();
                                        onPick(s.id);
                                        scrollToSection(s.id);
                                    }}
                                >
                                    {order !== null && (
                                        <span className="n">{sectionNumber(order, i)}</span>
                                    )}
                                    <SectionIcon name={sectionIcon(s)} className="ic" />
                                    <span className="tt">{s.title}</span>
                                    {done && (
                                        <span className="st" aria-label={t('sections.done')}>
                                            ✓
                                        </span>
                                    )}
                                    {active === s.id && <span className="live" aria-hidden />}
                                </a>
                            </li>
                        );
                    })}
                </ul>
            </nav>
            {mode === 'edit' && (
                <HudButton
                    type="button"
                    className="sd-addline"
                    disabled={!onAddSection}
                    onClick={onAddSection}
                >
                    <Plus className="size-4" aria-hidden />
                    {t('scenes.addSection')}
                </HudButton>
            )}
        </>
    );
}

export function SceneChapters(props: Props) {
    const { campaignId, current } = props;

    const t = useTranslations('scenarioDesk.scenes');

    const pagesQuery = useScenarioPages(campaignId).data;

    const pages = useMemo(() => pagesQuery ?? [], [pagesQuery]);

    const thumb = useSceneThumb(campaignId, sceneCover(current.content));

    const scenes = useMemo(
        () => groupIndex(pages).arcs.flatMap((a) => a.pages),
        [pages]
    );

    const currentIsScene = scenes.some((s) => s.id === current.id);

    const currentCard = (number: number | null) => (
        <SceneCard
            key={current.id}
            active
            scene={{
                number,
                title: current.title,
                thumb,
                sectionCount: current.content.sections.length,
                status: current.status,
            }}
        >
            <Sections {...props} order={sceneOrderOf(pages, current.id)} />
        </SceneCard>
    );

    return (
        <section className="sd-panel" data-tour="scenario.scenes">
            <Link href={`/campaigns/${campaignId}`} className="sd-back">
                <ChevronLeft className="size-4" aria-hidden />
                {t('back')}
            </Link>
            <div className="sd-ph">
                <h2>{t('title')}</h2>
                {current.arc && <span className="sd-ph-r">{current.arc}</span>}
            </div>
            <ul className="sd-scenes">
                {!currentIsScene && currentCard(null)}
                {scenes.map((s) =>
                    s.id === current.id ? (
                        currentCard(s.number)
                    ) : (
                        <SceneCard
                            key={s.id}
                            href={`/campaigns/${campaignId}/dm/scenario/${s.id}`}
                            scene={{
                                number: s.number,
                                title: s.title,
                                thumb: DEFAULT_SCENE_THUMB,
                                status: s.status,
                            }}
                        />
                    )
                )}
            </ul>
        </section>
    );
}
