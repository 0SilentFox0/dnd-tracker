import { UnitBasicInfo } from './UnitBasicInfo';

import { IconUrlField } from '@/components/common/fields/IconUrlField';
import type { UnitFormFieldsState } from '@/lib/hooks/units/form';
import type { Translator } from '@/lib/i18n/translate/translator';

export function UnitBasicTab({
    editor,
    t,
}: {
    editor: UnitFormFieldsState;
    t: Translator;
}) {
    const { data: formData, change } = editor.form;

    return (
        <div className="space-y-4">
            <UnitBasicInfo
                formData={formData}
                options={editor.options}
                onChange={change}
            />
            <IconUrlField
                id="avatar"
                label={t('units.basic.avatar')}
                value={formData.avatar ?? ''}
                onChange={(avatar) => change({ avatar: avatar || null })}
                fallbackText={formData.name || '?'}
            />
        </div>
    );
}
