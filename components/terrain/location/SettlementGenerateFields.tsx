'use client';

import { useTranslations } from 'next-intl';

import { SelectField } from '@/components/ui/select-field';
import { SwitchField } from '@/components/ui/switch-field';
import { DEFAULT_SETTLEMENT_SIZE, SETTLEMENT_SIZES, type SettlementSizeId } from '@/lib/constants/terrain/settlement';
import type { LocationGenParams } from '@/lib/utils/terrain/generate/settlement/params';
import type { SettlementKind } from '@/types/maps/terrain';

const KINDS: SettlementKind[] = ['hamlet', 'village', 'town', 'city', 'capital'];

const SIZES = Object.keys(SETTLEMENT_SIZES) as SettlementSizeId[];

const SWITCHES = ['wall', 'river', 'coast', 'terrainOnly'] as const;

export function SettlementGenerateFields({ value, onChange }: { value: LocationGenParams; onChange(next: LocationGenParams): void }) {
    const t = useTranslations('terrain.location.generate');

    return (
        <div className="flex flex-col gap-3">
            <SelectField
                aria-label={t('kind')}
                value={value.kind}
                onValueChange={(kind) => onChange({ ...value, kind: kind as SettlementKind, size: DEFAULT_SETTLEMENT_SIZE[kind as SettlementKind] })}
                options={KINDS.map((kind) => ({ value: kind, label: t(`kinds.${kind}`) }))}
            />
            <SelectField
                aria-label={t('size')}
                value={value.size}
                onValueChange={(size) => onChange({ ...value, size: size as SettlementSizeId })}
                options={SIZES.map((size) => ({ value: size, label: t(`sizes.${size}`) }))}
            />
            {SWITCHES.map((key) => (
                <SwitchField
                    key={key}
                    id={`generate-settlement-${key}`}
                    label={t(key)}
                    checked={value[key]}
                    onCheckedChange={(checked) => onChange({ ...value, [key]: checked })}
                />
            ))}
        </div>
    );
}
