'use client';

import { useTranslations } from 'next-intl';

import { HudButton } from '@/components/hud';
import { Button } from '@/components/ui/button';
import { SelectField } from '@/components/ui/select-field';
import {
    LOCATION_TEMPLATE_KEYS,
    LOCATION_TEMPLATES,
    type LocationTemplateKey,
} from '@/lib/constants/world-location-templates';
import { useTranslator } from '@/lib/i18n/use-translator';
import { suggestTemplate } from '@/lib/utils/world/location-template';
import type { LocationMarkerRef } from '@/types/world-location';

const isKey = (v: string | null): v is LocationTemplateKey =>
    !!v && (LOCATION_TEMPLATE_KEYS as readonly string[]).includes(v);

export function LocationTemplatePicker({
    marker,
    kind,
    actions,
}: {
    marker: LocationMarkerRef;
    kind: string | null;
    actions: {
        onKind: (kind: string | null) => void;
        onApply: (labels: string[]) => void;
    };
}) {
    const t = useTranslations('worldLocation.facts.template');

    const tt = useTranslator('worldLocation');

    const suggested = kind ? null : suggestTemplate({ kind: marker.kind ?? 'point', icon: marker.icon });

    return (
        <div className="space-y-1.5">
            <div className="flex items-center gap-2">
                <SelectField
                    aria-label={t('label')}
                    value={kind ?? ''}
                    allowNone
                    noneLabel={t('none')}
                    className="min-w-0 flex-1"
                    options={LOCATION_TEMPLATE_KEYS.map((key) => ({
                        value: key,
                        label: tt(`templates.${key}.name`),
                    }))}
                    onValueChange={(v) => actions.onKind(v || null)}
                />
                <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={!isKey(kind)}
                    onClick={() =>
                        isKey(kind) &&
                        actions.onApply(
                            LOCATION_TEMPLATES[kind].fields.map((id) =>
                                tt(`templates.${kind}.fields.${id}`)
                            )
                        )
                    }
                >
                    {t('apply')}
                </Button>
            </div>
            {suggested ? (
                <HudButton
                    className="text-xs text-hud-accent-fg"
                    onClick={() => actions.onKind(suggested)}
                >
                    {t('suggested', { name: tt(`templates.${suggested}.name`) })}
                </HudButton>
            ) : null}
        </div>
    );
}
