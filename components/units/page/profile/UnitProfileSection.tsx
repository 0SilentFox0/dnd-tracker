'use client';

import type { UseQueryResult } from '@tanstack/react-query';

import { UnitGalleryPanel } from './UnitGalleryPanel';
import { UnitLorePanel } from './UnitLorePanel';
import { UnitProfileFacts } from './UnitProfileFacts';
import { UnitProfileLoader } from './UnitProfileLoader';

import type { UnitProfileResponse } from '@/types/unit-profile';

export function UnitProfileSection({
    campaignId,
    unitId,
    query,
}: {
    campaignId: string;
    unitId: string;
    query: UseQueryResult<UnitProfileResponse>;
}) {
    return (
        <UnitProfileLoader
            campaignId={campaignId}
            unitId={unitId}
            query={query}
        >
            {({ values, image, update, canEdit }) => (
                <>
                    <UnitLorePanel
                        campaignId={campaignId}
                        lore={values.lore}
                        edit={
                            canEdit
                                ? { image, onChange: (lore) => update({ lore }) }
                                : undefined
                        }
                    />
                    <UnitProfileFacts
                        campaignId={campaignId}
                        facts={values.facts}
                        edit={
                            canEdit
                                ? {
                                      image,
                                      onChange: (facts) => update({ facts }),
                                  }
                                : undefined
                        }
                    />
                    <UnitGalleryPanel
                        urls={values.gallery}
                        edit={
                            canEdit
                                ? {
                                      image,
                                      onChange: (gallery) =>
                                          update({ gallery }),
                                  }
                                : undefined
                        }
                    />
                </>
            )}
        </UnitProfileLoader>
    );
}
