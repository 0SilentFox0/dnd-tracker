'use client';
import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { SelectField } from '@/components/ui/select-field';
import { SwitchField } from '@/components/ui/switch-field';
import { Textarea } from '@/components/ui/textarea';
import type { QuestInput } from '@/types/campaign/quests';

export function QuestFields({
    data,
    set,
    onPickMarker,
}: {
    data: QuestInput;
    set: <K extends keyof QuestInput>(key: K, value: QuestInput[K]) => void;
    onPickMarker: () => void;
}) {
    const t = useTranslations('quests');

    return (
        <>
            <Label htmlFor="quest-title">{t('name')}</Label>
            <Input
                id="quest-title"
                required
                maxLength={200}
                value={data.title}
                onChange={(e) => set('title', e.target.value)}
            />
            <div className="grid grid-cols-2 gap-3">
                {(['kind', 'status'] as const).map((field) => (
                    <div key={field} className="space-y-2">
                        <Label htmlFor={`quest-${field}`}>{t(field)}</Label>
                        <SelectField
                            id={`quest-${field}`}
                            value={data[field]}
                            options={(field === 'kind'
                                ? (['main', 'side'] as const)
                                : (['active', 'completed', 'failed'] as const)
                            ).map((value) => ({ value, label: t(value) }))}
                            onValueChange={(value) =>
                                field === 'kind'
                                    ? set('kind', value as QuestInput['kind'])
                                    : set(
                                          'status',
                                          value as QuestInput['status']
                                      )
                            }
                        />
                    </div>
                ))}
            </div>
            <SwitchField
                id="quest-visible"
                label={t('visible')}
                checked={data.visible}
                onCheckedChange={(value) => set('visible', value)}
            />
            {(['description', 'notes', 'reward'] as const).map((field) => (
                <div key={field} className="space-y-2">
                    <Label htmlFor={`quest-${field}`}>{t(field)}</Label>
                    <Textarea
                        id={`quest-${field}`}
                        maxLength={field === 'reward' ? 2000 : 10000}
                        value={data[field]}
                        onChange={(e) => set(field, e.target.value)}
                    />
                </div>
            ))}
            <div className="flex flex-wrap gap-2">
                <Button type="button" variant="outline" onClick={onPickMarker}>
                    {t('pickMarker')}
                </Button>
                {data.markerId && (
                    <Button
                        type="button"
                        variant="outline"
                        onClick={() => set('markerId', null)}
                    >
                        {t('clearMarker')}
                    </Button>
                )}
            </div>
        </>
    );
}
