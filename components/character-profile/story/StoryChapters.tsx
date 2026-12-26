'use client';

import { useTranslations } from 'next-intl';

import { HudSegmented } from '@/components/hud';
import { HudSection } from '@/components/hud/form';
import { ScenarioBook } from '@/components/scenario/book/ScenarioBook';
import { BadgeFrame } from '@/components/scenario/desk/ornaments';
import { ScenarioRichText } from '@/components/scenario/page/ScenarioRichText';
import {
    READER_SIZES,
    useReaderPrefs,
} from '@/lib/hooks/scenario/useReaderPrefs';
import type { StoryChapter } from '@/types/campaign/scenario';

export function StoryChapters({
    chapters,
    campaignId,
}: {
    chapters: StoryChapter[];
    campaignId: string;
}) {
    const t = useTranslations('characterProfile.story');

    const prefs = useReaderPrefs();

    if (!chapters.length) return null;

    return (
        <HudSection panel title={t('chapters')}>
            <HudSegmented
                id="story-reader-size"
                label={t('readerSize')}
                value={prefs.size}
                onValueChange={prefs.setSize}
                options={READER_SIZES.map((v) => ({ value: v, label: v }))}
                classNames={{ root: 'mb-3' }}
            />
            <ScenarioBook variant="inline" readerPrefs>
                {chapters.map((c, i) => (
                    <section key={c.id} className="!mt-6 first:!mt-0">
                        <span className="sd-badge sd-badge--sm">
                            <BadgeFrame />
                            <span>{i + 1}</span>
                        </span>
                        <h3>{c.title}</h3>
                        <div className="story">
                            {c.rows.map((doc, i) => (
                                <ScenarioRichText
                                    key={i}
                                    doc={doc}
                                    campaignId={campaignId}
                                    ornate
                                />
                            ))}
                        </div>
                    </section>
                ))}
            </ScenarioBook>
        </HudSection>
    );
}
