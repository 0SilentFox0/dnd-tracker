'use client';

import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';
import { SelectField } from '@/components/ui/select-field';
import type {
    IllusionGroupsForm,
    IllusionHero,
    IllusionMember,
} from '@/lib/hooks/battle/modes/maze';
import { useUnitPicker } from '@/lib/hooks/units';
import type { IllusionDisguise } from '@/types/battle-grid';

function MaskPicker({
    campaignId,
    label,
    value,
    onChange,
}: {
    campaignId: string;
    label: string;
    value: IllusionDisguise | null;
    onChange: (d: IllusionDisguise) => void;
}) {
    const tPick = useTranslations('battleDm.addParticipant');

    const picker = useUnitPicker(campaignId, true);

    const units = picker.tiers.flatMap((tier) => tier.units);

    const options = units.map((u) => ({ value: u.id, label: u.name }));

    if (value?.unitId && !units.some((u) => u.id === value.unitId))
        options.push({ value: value.unitId, label: value.name });

    const pickUnit = (id: string) => {
        const unit = units.find((u) => u.id === id);

        if (unit)
            onChange({
                name: unit.name,
                unitId: unit.id,
                ...(unit.avatar ? { avatar: unit.avatar } : {}),
            });
    };

    return (
        <div className="space-y-1">
            <div className="text-xs text-hud-muted">{label}</div>
            <div className="flex gap-2">
                <SelectField
                    aria-label={tPick('race')}
                    value={picker.raceKey}
                    onValueChange={picker.selectRace}
                    placeholder={tPick('pickRace')}
                    options={picker.raceOptions.map((r) => ({
                        value: r.key,
                        label: `${r.label} (${r.count})`,
                    }))}
                />
                <SelectField
                    aria-label={label}
                    value={value?.unitId ?? ''}
                    onValueChange={pickUnit}
                    placeholder={tPick('pickUnit')}
                    options={options}
                    disabled={!picker.raceKey && !value}
                />
            </div>
        </div>
    );
}

interface GroupProps {
    campaignId: string;
    heroes: IllusionHero[];
    form: IllusionGroupsForm;
    groupIndex: number;
}

function MemberRow({
    campaignId,
    heroes,
    form,
    groupIndex,
    memberIndex,
    member,
}: GroupProps & { memberIndex: number; member: IllusionMember }) {
    const t = useTranslations('battleDm.maze.illusion');

    const tPick = useTranslations('battleDm.addParticipant');

    const tActions = useTranslations('common.actions');

    const patch = (change: Partial<IllusionMember>) =>
        form.patchMember(groupIndex, memberIndex, change);

    return (
        <div className="space-y-2 rounded-sm border border-hud-rule/60 p-2">
            <div className="flex gap-2">
                <SelectField
                    aria-label={`${tPick('hero')} ${groupIndex + 1}.${memberIndex + 1}`}
                    value={member.id}
                    onValueChange={(id) => patch({ id })}
                    placeholder={tPick('pickHero')}
                    options={form.heroOptions(groupIndex, memberIndex)}
                />
                <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={form.rows[groupIndex].heroes.length <= 2}
                    onClick={() => form.removeMember(groupIndex, memberIndex)}
                >
                    {tActions('remove')}
                </Button>
            </div>
            {/* keyed by hero: the race browsed in the picker must not pass to another row */}
            <MaskPicker
                key={member.id}
                campaignId={campaignId}
                label={t('heroAppearsAs', {
                    group: groupIndex + 1,
                    name:
                        heroes.find((hero) => hero.id === member.id)?.name ??
                        tPick('hero'),
                })}
                value={member.disguise}
                onChange={(disguise) => patch({ disguise })}
            />
        </div>
    );
}

export function MazeIllusionGroup(props: GroupProps) {
    const { form, groupIndex } = props;

    const tActions = useTranslations('common.actions');

    const members = form.rows[groupIndex].heroes;

    return (
        <section className="space-y-3 rounded-lg border border-hud-rule p-3">
            <header className="flex items-center justify-between">
                <h3 className="text-sm font-medium">#{groupIndex + 1}</h3>
                <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => form.removeGroup(groupIndex)}
                >
                    {tActions('remove')}
                </Button>
            </header>
            {members.map((member, memberIndex) => (
                <MemberRow
                    key={memberIndex}
                    {...props}
                    memberIndex={memberIndex}
                    member={member}
                />
            ))}
            <Button
                type="button"
                aria-label={`${tActions('add')} (${groupIndex + 1})`}
                variant="outline"
                disabled={members.length >= 20}
                onClick={() => form.addMember(groupIndex)}
            >
                {tActions('add')}
            </Button>
        </section>
    );
}
