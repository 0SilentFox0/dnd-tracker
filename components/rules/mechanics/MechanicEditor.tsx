'use client';

import { useTranslations } from 'next-intl';
import { Trash2 } from 'lucide-react';

import { useIssueText } from './use-issue-text';

import { AbilityListEditor } from '@/components/abilities';
import { HudSegmented } from '@/components/hud';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { SwitchField } from '@/components/ui/switch-field';
import { Textarea } from '@/components/ui/textarea';
import { useConfirm } from '@/lib/hooks/common';
import type { useCustomMechanics } from '@/lib/hooks/mechanics';
import { onDemand } from '@/lib/i18n/scopes/on-demand-messages';
import type { CustomMechanic } from '@/lib/utils/rules/mechanics/custom-mechanics';
import type { RuleCard } from '@/types/rule-book';

const AUDIENCES = ['all', 'heroes', 'units'] as const;

function BookSwitch({
    mechanic,
    onChange,
}: {
    mechanic: CustomMechanic;
    onChange: (next: CustomMechanic) => void;
}) {
    const t = useTranslations('rules.customMechanics');

    return (
        <SwitchField
            id={`mechanic-${mechanic.id}-book`}
            label={t('hideFromBook')}
            description={t('hideFromBookHint')}
            checked={mechanic.inBook === false}
            onCheckedChange={(hidden) => {
                const { inBook: _inBook, ...shown } = mechanic;

                onChange(hidden ? { ...shown, inBook: false } : shown);
            }}
        />
    );
}

const NotePreview = onDemand<{ card: RuleCard }>('ruleBook', () =>
    import('@/components/rule-book/NotePreview').then((m) => m.NotePreview)
);

function PlayerNote({
    mechanic,
    title,
    onChange,
}: {
    mechanic: CustomMechanic;
    title: string;
    onChange: (next: CustomMechanic) => void;
}) {
    const t = useTranslations('rules.customMechanics');

    const id = `mechanic-${mechanic.id}-note`;

    return (
        <div className="space-y-1">
            <Label htmlFor={id}>{t('playerNote')}</Label>
            <Textarea
                id={id}
                maxLength={600}
                value={mechanic.playerNote ?? ''}
                onChange={(e) => {
                    const { playerNote: _playerNote, ...rest } = mechanic;

                    const playerNote = e.target.value;

                    onChange(playerNote ? { ...rest, playerNote } : rest);
                }}
            />
            {mechanic.playerNote && (
                <NotePreview card={{ title, gist: mechanic.playerNote }} />
            )}
        </div>
    );
}

export function MechanicEditor({
    campaignId,
    mechanic,
    issues,
    actions,
}: {
    campaignId: string;
    mechanic: CustomMechanic;
    issues: ReturnType<ReturnType<typeof useCustomMechanics>['issuesOf']>;
    actions: ReturnType<typeof useCustomMechanics>['actions'];
}) {
    const t = useTranslations('rules.customMechanics');

    const confirm = useConfirm();

    const issueText = useIssueText();

    const tReady = useTranslations('rules.readyMechanics');

    const nameId = `mechanic-${mechanic.id}-name`;

    const { ready, ability } = mechanic;

    // the editor shows the ability's name, the raw id while a ready mechanic is unnamed
    const shownName =
        mechanic.name || (ready ? tReady(`${ready}.name`) : ability.name);

    // the ability carries the same name into the battle log
    const rename = (name: string) =>
        actions.update({
            ...mechanic,
            name,
            ability: { ...ability, name: name || (ready ?? name) },
        });

    const remove = async () => {
        const ok = await confirm({
            title: t('deleteTitle', { name: mechanic.name }),
            destructive: true,
        });

        if (ok) actions.remove(mechanic.id);
    };

    return (
        <div className="space-y-3">
            {issues.length > 0 && (
                <p role="alert" className="text-sm text-hud-danger">
                    {issueText(issues)}
                </p>
            )}
            {ready && (
                <p className="text-sm text-hud-muted">
                    {tReady(`${ready}.description`)}
                </p>
            )}
            <div className="space-y-1">
                <Label htmlFor={nameId}>{t('name')}</Label>
                <Input
                    id={nameId}
                    maxLength={60}
                    value={mechanic.name}
                    placeholder={ready ? shownName : t('namePlaceholder')}
                    aria-invalid={
                        (!ready && !mechanic.name.trim()) || undefined
                    }
                    onChange={(e) => rename(e.target.value)}
                />
            </div>
            <div className="space-y-1">
                <p className="text-sm text-hud-muted">{t('appliesTo')}</p>
                <HudSegmented
                    id={`mechanic-${mechanic.id}-applies`}
                    label={t('appliesTo')}
                    value={mechanic.appliesTo}
                    options={AUDIENCES.map((value) => ({
                        value,
                        label: t(`appliesToOptions.${value}`),
                    }))}
                    onValueChange={(appliesTo) =>
                        actions.update({ ...mechanic, appliesTo })
                    }
                />
            </div>
            <BookSwitch mechanic={mechanic} onChange={actions.update} />
            <PlayerNote
                mechanic={mechanic}
                title={shownName}
                onChange={actions.update}
            />
            <AbilityListEditor
                display={{ single: true, unnamed: true, mechanic: true }}
                campaignId={campaignId}
                value={[{ ...ability, name: shownName }]}
                onChange={([next]) =>
                    next &&
                    actions.update({
                        ...mechanic,
                        ability: { ...next, name: ability.name },
                    })
                }
            />
            {!ready && (
                <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="text-hud-danger"
                    onClick={() => void remove()}
                >
                    <Trash2 aria-hidden />
                    {t('delete')}
                </Button>
            )}
        </div>
    );
}
