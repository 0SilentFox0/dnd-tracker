'use client';

import { useTranslations } from 'next-intl';

import { SelectField } from '@/components/ui/select-field';

type Titled = { id: string; title: string };

const optionsOf = (items: readonly Titled[]) =>
    items.map((s) => ({ value: s.id, label: s.title }));

/** The scene and its section after which the reveal happens */
export function AfterSectionPicker({
    scenes,
    sections,
    value,
    onScene,
    onSection,
}: {
    scenes: readonly Titled[];
    sections: readonly Titled[];
    value: { pageId: string; sectionId: string };
    onScene(pageId: string): void;
    onSection(sectionId: string): void;
}) {
    const t = useTranslations('scenario.reveal');

    return (
        <>
            <SelectField
                aria-label={t('scene')}
                value={value.pageId}
                onValueChange={onScene}
                options={optionsOf(scenes)}
                placeholder={t('scene')}
                className="w-auto min-w-40"
            />
            <SelectField
                aria-label={t('sceneSection')}
                value={value.sectionId}
                onValueChange={onSection}
                options={optionsOf(sections)}
                placeholder={t('pickSection')}
                className="w-auto min-w-40"
            />
        </>
    );
}
