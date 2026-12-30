'use client';

import { useTranslations } from 'next-intl';

import type { ItemSpellLimits } from '@/components/artifacts/casting/ItemSpellFields';
import { PropertyFields } from '@/components/artifacts/form/ArtifactPropertyFields';
import { ItemCastingFields } from '@/components/artifacts/form/ItemCastingFields';
import { ItemChargesFields } from '@/components/artifacts/form/ItemChargesFields';
import { HudSection } from '@/components/hud/form';
import { SwitchField } from '@/components/ui/switch-field';
import {
    ArtifactSlot,
    PROPERTY_SLOTS,
} from '@/lib/constants/content/artifacts';
import { patchDefined } from '@/lib/utils/common/records/patch-defined';
import type { ItemKind, ItemStats } from '@/lib/utils/items/item-stats';

const defaultKind = (slot: string): ItemKind =>
    slot === ArtifactSlot.ARMOR
        ? 'armor'
        : slot === ArtifactSlot.SHIELD
          ? 'shield'
          : 'weapon';

interface ArtifactItemFieldsProps {
    campaignId: string;
    name: string;
    slot: string;
    value: ItemStats | null | undefined;
    onChange: (next: ItemStats | null) => void;
    itemsEnabled: boolean;
    withProperty: boolean;
    limits?: ItemSpellLimits;
}

export function ArtifactItemFields({
    campaignId,
    name,
    slot,
    value,
    onChange,
    itemsEnabled,
    withProperty,
    limits,
}: ArtifactItemFieldsProps) {
    const t = useTranslations('artifacts.item');

    const stats: ItemStats = value ?? {};

    const set = (patch: Partial<ItemStats>) => {
        const next = patchDefined(stats, patch);

        onChange(Object.keys(next).length > 0 ? next : null);
    };

    const charges = stats.charges;

    return (
        <HudSection title={t('title')} className="space-y-3">
            <SwitchField
                id="item-gear"
                label={t('gear')}
                checked={stats.unique === false}
                onCheckedChange={(v) => set({ unique: v ? false : undefined })}
            />
            {/* a property the new slot refuses must still be removable */}
            {((withProperty && PROPERTY_SLOTS.has(slot)) || stats.property) && (
                <SwitchField
                    id="item-property"
                    label={t('property')}
                    checked={!!stats.property}
                    onCheckedChange={(v) =>
                        set({
                            property: v
                                ? { appliesTo: { kinds: [defaultKind(slot)] } }
                                : undefined,
                            ...(v && { consumable: undefined }),
                        })
                    }
                />
            )}
            {stats.property && (
                <PropertyFields
                    campaignId={campaignId}
                    name={name}
                    property={stats.property}
                    onChange={(property) => set({ property })}
                />
            )}
            {itemsEnabled && (
                <>
                    <ItemCastingFields
                        campaignId={campaignId}
                        value={stats}
                        onChange={set}
                        limits={limits}
                    />
                    <SwitchField
                        id="item-attunement"
                        label={t('attunement')}
                        checked={!!stats.attunement}
                        onCheckedChange={(v) =>
                            set({ attunement: v || undefined })
                        }
                    />
                    <ItemChargesFields stats={stats} onChange={set} />
                    <SwitchField
                        id="item-consumable"
                        label={t('consumable')}
                        checked={!!stats.consumable}
                        disabled={!!stats.property}
                        onCheckedChange={(v) =>
                            set({
                                consumable: v || undefined,
                                ...(v &&
                                    charges && {
                                        charges: {
                                            max: charges.max,
                                            rest: null,
                                        },
                                    }),
                            })
                        }
                    />
                </>
            )}
        </HudSection>
    );
}
