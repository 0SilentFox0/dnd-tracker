'use client';

import { FactsEditor } from '../facts/FactsEditor';
import { LazyRichPageEditor as RichPageEditor } from '../LazyRichPageEditor';
import { RichPageGallery } from '../RichPageGallery';
import type { ProfileLabels, ProfileState, ProfileValues } from './types';

export function ProfileFieldsEditor<V extends ProfileValues>({
    campaignId,
    state,
    labels,
    galleryMax,
}: {
    campaignId: string;
    state: ProfileState<V>;
    labels: ProfileLabels;
    galleryMax: number;
}) {
    const { values, image, update, canEdit } = state;

    if (!canEdit) return null;

    return (
        <div className="space-y-6">
            <section className="space-y-2">
                <h3 className="hud-label">{labels.lore}</h3>
                <RichPageEditor
                    lore="bestiary"
                    flush
                    campaignId={campaignId}
                    doc={values.lore}
                    image={image}
                    label={labels.lore}
                    onChange={(lore) => update({ lore } as Partial<V>)}
                />
            </section>
            <section className="space-y-2">
                <h3 className="hud-label">{labels.facts}</h3>
                <FactsEditor
                    campaignId={campaignId}
                    facts={values.facts}
                    flush
                    image={image}
                    onChange={(facts) => update({ facts } as Partial<V>)}
                />
            </section>
            <section className="space-y-2">
                <h3 className="hud-label">{labels.gallery}</h3>
                <RichPageGallery
                    bare
                    urls={values.gallery}
                    max={galleryMax}
                    image={image}
                    onChange={(gallery) => update({ gallery } as Partial<V>)}
                />
            </section>
        </div>
    );
}
