'use client';

import { useTranslations } from 'next-intl';

import { HudSegmented } from '@/components/hud';
import type { LayoutEditorOf } from '@/lib/hooks/battle-interface';
import type { HudKey } from '@/lib/utils/common/hud-layout';

const AUDIENCES = ['all', 'dm', 'player'] as const;

/** «Who sees it», for a block that has a copy and for the copy */
export function AudienceTab<Id extends string>({
    editor,
    id,
}: {
    editor: LayoutEditorOf<Id>;
    id: HudKey<Id>;
}) {
    const t = useTranslations('interfaceEditor.editor');

    const { draft, edit, def } = editor;

    const current = def.hud.audienceOf(draft.blocks, id);

    const options = AUDIENCES.map((value) => ({
        value,
        label: t(`audiences.${value}`),
        unavailable:
            value !== current && !def.hud.seeBlock(draft.blocks, id, value),
    }));

    return (
        <div className="space-y-2">
            <h4 className="font-semibold text-hud-ink">{t('audience')}</h4>
            <HudSegmented
                id="ie-audience"
                label={t('audience')}
                value={current}
                options={options}
                onValueChange={(value) => edit.see(id, value)}
                classNames={{
                    root: 'grid grid-cols-3 gap-1',
                    item: 'justify-center px-1',
                }}
            />
            <p className="text-sm text-hud-muted">{t('audienceNote')}</p>
            {options.some((option) => option.unavailable) && (
                <p className="text-sm text-hud-muted">{t('audienceBlocked')}</p>
            )}
        </div>
    );
}
