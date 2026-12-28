import { useTranslations } from 'next-intl';

import { MagicPool } from '../magic/MagicPool';
import { MagicTab } from '../tabs/MagicTab';
import type { EditorState, SystemUi } from './types';

import { HudSection } from '@/components/hud/form';
import { Label } from '@/components/ui/label';
import { SelectField } from '@/components/ui/select-field';
import {
    SPELLCASTING_ABILITIES,
    toSpellcastingAbility,
} from '@/lib/constants/abilities';

export function MagicEditTab({
    state,
    ui: Ui,
}: {
    state: EditorState;
    ui: SystemUi;
}) {
    const t = useTranslations('characterProfile');

    const tg = useTranslations('gameTerms');

    const { spellcasting } = state.editor.form;

    if (Ui.MagicTab)
        return (
            <>
                <MagicPool />
                <Ui.MagicTab />
            </>
        );

    return (
        <div className="space-y-5">
            <HudSection title={t('editor.spellAbility')}>
                <div className="space-y-2">
                    <Label htmlFor="spellcastingAbility" className="sr-only">
                        {t('editor.spellAbility')}
                    </Label>
                    <SelectField
                        id="spellcastingAbility"
                        value={spellcasting.data.spellcastingAbility ?? ''}
                        onValueChange={(v) =>
                            spellcasting.set(
                                'spellcastingAbility',
                                toSpellcastingAbility(v)
                            )
                        }
                        options={SPELLCASTING_ABILITIES.map((key) => ({
                            value: key,
                            label: tg(`abilities.${key}.label`),
                        }))}
                        allowNone
                        noneLabel={t('editor.none')}
                    />
                    <p className="text-xs text-muted-foreground">
                        {t('editor.spellAbilityHint')}
                    </p>
                </div>
            </HudSection>
            <MagicTab />
        </div>
    );
}
