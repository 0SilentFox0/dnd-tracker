import { UnitProfileEditor } from './UnitProfileEditor';
import { UnitStatblockFields } from './UnitStatblockFields';

import type { UnitFormFieldsState } from '@/lib/hooks/units/form';
import type { Translator } from '@/lib/i18n/translate/translator';

export function UnitLoreTab({
    campaignId,
    unitId,
    editor,
    t,
}: {
    campaignId: string;
    unitId?: string;
    editor: UnitFormFieldsState;
    t: Translator;
}) {
    const { data: formData, change } = editor.form;

    return (
        <div className="space-y-6">
            {formData.cr != null && (
                <UnitStatblockFields
                    part="identity"
                    formData={formData}
                    onChange={change}
                />
            )}
            {unitId ? (
                <UnitProfileEditor campaignId={campaignId} unitId={unitId} />
            ) : (
                <p className="text-sm text-hud-muted">
                    {t('units.form.loreHint')}
                </p>
            )}
        </div>
    );
}
