'use client';

import { useTranslations } from 'next-intl';

import { LazyRichPageEditor as RichPageEditor } from '../LazyRichPageEditor';
import type { ImageUploadPort } from '../types';
import { FactsFieldsEditor } from './FactsFieldsEditor';

import { CommaListInput } from '@/components/ui/comma-list-input';
import type { PageFacts } from '@/types/campaign/rich-page';

function Heading({ children }: { children: string }) {
    return <h3 className="hud-label mb-1.5">{children}</h3>;
}

export function FactsEditor({
    campaignId,
    facts,
    image,
    flush = false,
    onChange,
}: {
    campaignId: string;
    facts: PageFacts;
    image: ImageUploadPort;
    flush?: boolean;
    onChange: (facts: PageFacts) => void;
}) {
    const t = useTranslations('richPage.fields');

    return (
        <div className="space-y-4">
            <div>
                <Heading>{t('tags')}</Heading>
                <CommaListInput
                    aria-label={t('tags')}
                    value={facts.tags}
                    onChange={(tags) => onChange({ ...facts, tags })}
                />
            </div>
            <div>
                <Heading>{t('fields')}</Heading>
                <FactsFieldsEditor
                    value={facts.fields}
                    onChange={(fields) => onChange({ ...facts, fields })}
                />
            </div>
            <div>
                <Heading>{t('text')}</Heading>
                <p className="mb-2 text-xs text-hud-muted">{t('secretHint')}</p>
                <RichPageEditor
                    campaignId={campaignId}
                    doc={facts.text}
                    image={image}
                    flush={flush}
                    label={t('editorLabel')}
                    onChange={(text) => onChange({ ...facts, text })}
                />
            </div>
        </div>
    );
}
