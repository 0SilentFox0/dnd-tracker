'use client';

import { useTranslations } from 'next-intl';

import { FormDialog } from '@/components/common/dialogs/FormDialog';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { NumberInput } from '@/components/ui/number-input';
import {
    Select,
    SelectContent,
    SelectGroup,
    SelectItem,
    SelectLabel,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import {
    ParticipantSide,
    ParticipantSourceType,
    type ParticipantSourceTypeValue,
} from '@/lib/constants/battle';
import { UNIT_QUANTITY as QUANTITY } from '@/lib/constants/battle-units';
import { useAddParticipantForm } from '@/lib/hooks/battle';
import type { BattleParticipant } from '@/types/battle';
import type { AddParticipantData } from '@/types/battle-actions';

const FORM_ID = 'add-participant-form';

interface AddParticipantDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    campaignId: string;
    onAdd: (data: AddParticipantData) => void;
    status?: { isPending?: boolean; isError?: boolean };
    /** map mode: the unit is not added right away but waits for a cell click */
    onPlace?: (data: AddParticipantData) => void;
    defaultReserved?: boolean;
    inBattle?: BattleParticipant[];
}

export function AddParticipantDialog({
    open,
    onOpenChange,
    campaignId,
    onAdd,
    status,
    onPlace,
    defaultReserved,
    inBattle,
}: AddParticipantDialogProps) {
    const t = useTranslations('battleDm.addParticipant');

    const tActions = useTranslations('common.actions');

    const {
        form: { type, side, characterId, quantity, reserved },
        set,
        characters,
        picker,
        submit: { placing, canSubmit, handleSubmit },
    } = useAddParticipantForm({
        campaignId,
        open,
        onOpenChange,
        onAdd,
        onPlace,
        isError: status?.isError,
        defaultReserved,
        inBattle,
    });

    const { unitId } = picker;

    return (
        <FormDialog
            dialog={{
                open,
                onOpenChange,
                size: 'md',
                title: t('title'),
                description: t('description'),
            }}
            submit={{
                label: status?.isPending
                    ? t('adding')
                    : placing
                      ? t('pickCell')
                      : tActions('add'),
                canSubmit,
                pending: status?.isPending,
            }}
            cancel={{ label: tActions('cancel') }}
            form={{ id: FORM_ID, className: 'space-y-4 py-2' }}
            onSubmit={handleSubmit}
        >
            <div className="space-y-2">
                <Label>{t('side')}</Label>
                <Select
                    value={side}
                    onValueChange={(v) => set.side(v as ParticipantSide)}
                >
                    <SelectTrigger aria-label={t('side')} className="w-full">
                        <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value={ParticipantSide.ALLY}>
                            {t('ally')}
                        </SelectItem>
                        <SelectItem value={ParticipantSide.ENEMY}>
                            {t('enemy')}
                        </SelectItem>
                    </SelectContent>
                </Select>
            </div>
            <div className="space-y-2">
                <Label>{t('type')}</Label>
                <Select
                    value={type}
                    onValueChange={(v) =>
                        set.type(v as ParticipantSourceTypeValue)
                    }
                >
                    <SelectTrigger aria-label={t('type')} className="w-full">
                        <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value={ParticipantSourceType.CHARACTER}>
                            {t('hero')}
                        </SelectItem>
                        <SelectItem value={ParticipantSourceType.UNIT}>
                            {t('unit')}
                        </SelectItem>
                    </SelectContent>
                </Select>
            </div>
            {type === ParticipantSourceType.CHARACTER && (
                <div className="space-y-2">
                    <Label>{t('hero')}</Label>
                    <Select value={characterId} onValueChange={set.characterId}>
                        <SelectTrigger aria-label={t('hero')} className="w-full">
                            <SelectValue
                                placeholder={
                                    characters.length > 0
                                        ? t('pickHero')
                                        : t('noHeroLeft')
                                }
                            />
                        </SelectTrigger>
                        <SelectContent>
                            {characters.map((c) => (
                                <SelectItem key={c.id} value={c.id}>
                                    {c.name}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </div>
            )}
            {type === ParticipantSourceType.UNIT && (
                <>
                    <div className="space-y-2">
                        <Label>{t('race')}</Label>
                        <Select
                            value={picker.raceKey}
                            onValueChange={picker.selectRace}
                        >
                            <SelectTrigger aria-label={t('race')} className="w-full">
                                <SelectValue placeholder={t('pickRace')} />
                            </SelectTrigger>
                            <SelectContent>
                                {picker.raceOptions.map((r) => (
                                    <SelectItem key={r.key} value={r.key}>
                                        {r.label} ({r.count})
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>
                    <div className="space-y-2">
                        <Label>{t('unit')}</Label>
                        <Select
                            value={unitId}
                            onValueChange={picker.setUnitId}
                            disabled={!picker.raceKey}
                        >
                            <SelectTrigger aria-label={t('unit')} className="w-full">
                                <SelectValue
                                    placeholder={
                                        picker.raceKey
                                            ? t('pickUnit')
                                            : t('pickRaceFirst')
                                    }
                                />
                            </SelectTrigger>
                            <SelectContent>
                                {picker.tiers.map((tier) => (
                                    <SelectGroup key={tier.level}>
                                        <SelectLabel>
                                            {t('level', {
                                                level: tier.level,
                                            })}
                                        </SelectLabel>
                                        {tier.units.map((u) => (
                                            <SelectItem key={u.id} value={u.id}>
                                                {u.name}
                                            </SelectItem>
                                        ))}
                                    </SelectGroup>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>
                    <div className="space-y-2">
                        <Label>{t('quantity')}</Label>
                        <NumberInput
                            aria-label={t('quantity')}
                            min={QUANTITY.min}
                            max={QUANTITY.max}
                            emptyValue={QUANTITY.min}
                            value={quantity}
                            onChange={set.quantity}
                        />
                    </div>
                </>
            )}
            <Label variant="plain" className="flex items-center gap-2 text-sm">
                <Checkbox
                    checked={reserved}
                    onCheckedChange={(v) => set.reserved(v === true)}
                />
                {t('reserve')}
            </Label>
        </FormDialog>
    );
}
