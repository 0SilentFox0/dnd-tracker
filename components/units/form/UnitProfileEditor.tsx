'use client';

import { useTranslations } from 'next-intl';

import { FactsEditor } from '@/components/rich-page/facts/FactsEditor';
import { LazyRichPageEditor as RichPageEditor } from '@/components/rich-page/LazyRichPageEditor';
import { RichPageGallery } from '@/components/rich-page/RichPageGallery';
import { UnitProfileLoader } from '@/components/units/page/profile/UnitProfileLoader';
import { UNIT_PROFILE_GALLERY_MAX } from '@/lib/constants/unit-profile';
import { useUnitProfile } from '@/lib/hooks/units';

export function UnitProfileEditor({
    campaignId,
    unitId,
}: {
    campaignId: string;
    unitId: string;
}) {
    const t = useTranslations('units.view.profile');

    const query = useUnitProfile(campaignId, unitId);

    return (
        <UnitProfileLoader
            campaignId={campaignId}
            unitId={unitId}
            query={query}
        >
            {({ values, image, update, canEdit }) =>
                canEdit ? (
                    <div className="space-y-6">
                        <section className="space-y-2">
                            <h3 className="hud-label">{t('lore')}</h3>
                            <RichPageEditor
                                lore="bestiary"
                                flush
                                campaignId={campaignId}
                                doc={values.lore}
                                image={image}
                                label={t('lore')}
                                onChange={(lore) => update({ lore })}
                            />
                        </section>
                        <section className="space-y-2">
                            <h3 className="hud-label">{t('facts')}</h3>
                            <FactsEditor
                                campaignId={campaignId}
                                facts={values.facts}
                                flush
                                image={image}
                                onChange={(facts) => update({ facts })}
                            />
                        </section>
                        <section className="space-y-2">
                            <h3 className="hud-label">{t('gallery')}</h3>
                            <RichPageGallery
                                bare
                                urls={values.gallery}
                                max={UNIT_PROFILE_GALLERY_MAX}
                                image={image}
                                onChange={(gallery) => update({ gallery })}
                            />
                        </section>
                    </div>
                ) : null
            }
        </UnitProfileLoader>
    );
}
