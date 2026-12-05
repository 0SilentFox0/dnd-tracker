'use client';

import { useTranslations } from 'next-intl';
import { Plus, X } from 'lucide-react';

import { HudIconButton } from '@/components/hud';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
    LOCATION_FIELD_KEY_MAX,
    LOCATION_FIELD_VALUE_MAX,
    LOCATION_FIELDS_MAX,
} from '@/lib/constants/world';
import type { LocationField } from '@/types/world-location';

export function LocationFieldsEditor({
    value,
    onChange,
}: {
    value: LocationField[];
    onChange: (next: LocationField[]) => void;
}) {
    const t = useTranslations('worldLocation.facts');

    const patch = (index: number, change: Partial<LocationField>) =>
        onChange(value.map((f, i) => (i === index ? { ...f, ...change } : f)));

    return (
        <div className="space-y-2">
            {value.map((field, i) => (
                <div key={i} className="flex items-center gap-2">
                    <Input
                        value={field.key}
                        maxLength={LOCATION_FIELD_KEY_MAX}
                        aria-label={t('fieldKey')}
                        className="w-2/5"
                        onChange={(e) => patch(i, { key: e.target.value })}
                    />
                    <Input
                        value={field.value}
                        maxLength={LOCATION_FIELD_VALUE_MAX}
                        aria-label={t('fieldValue')}
                        className="min-w-0 flex-1"
                        onChange={(e) => patch(i, { value: e.target.value })}
                    />
                    <HudIconButton
                        aria-label={t('removeField')}
                        onClick={() =>
                            onChange(value.filter((_, j) => j !== i))
                        }
                    >
                        <X aria-hidden />
                    </HudIconButton>
                </div>
            ))}
            <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={value.length >= LOCATION_FIELDS_MAX}
                onClick={() => onChange([...value, { key: '', value: '' }])}
            >
                <Plus aria-hidden />
                {t('addField')}
            </Button>
        </div>
    );
}
