'use client';

import { useTranslations } from 'next-intl';
import { Plus } from 'lucide-react';

import { SubclassSection } from './SubclassSection';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { MAX_CLASS_LEVEL } from '@/lib/constants/characters/classes';
import { useErrorTotals } from '@/lib/hooks/common';
import { shortId } from '@/lib/utils/common/short-id';
import { DEFAULT_SUBCLASS_LEVEL } from '@/systems/d20/constants/classes';
import type { ClassFormData } from '@/systems/d20/rules/classes/types';
import type { Subclass } from '@/systems/d20/types/classes';

interface SubclassesEditorProps {
    campaignId: string;
    form: {
        data: ClassFormData;
        set: React.Dispatch<React.SetStateAction<ClassFormData>>;
    };
    onValidityChange?: (ok: boolean, errorCount: number) => void;
}

export function SubclassesEditor({
    campaignId,
    form: { data, set },
    onValidityChange,
}: SubclassesEditorProps) {
    const t = useTranslations('classes');

    const { report, drop } = useErrorTotals(onValidityChange);

    const patchSubclass = (id: string, patch: Partial<Subclass>) =>
        set((prev) => ({
            ...prev,
            subclasses: prev.subclasses.map((s) =>
                s.id === id ? { ...s, ...patch } : s
            ),
        }));

    const add = () =>
        set((prev) => ({
            ...prev,
            subclassLevel: prev.subclassLevel ?? DEFAULT_SUBCLASS_LEVEL,
            subclasses: [
                ...prev.subclasses,
                { id: shortId(), name: '', features: [] },
            ],
        }));

    const remove = (id: string) => {
        drop(id);
        set((prev) => ({
            ...prev,
            subclasses: prev.subclasses.filter((s) => s.id !== id),
        }));
    };

    return (
        <div className="space-y-4">
            <div className="space-y-2">
                <Label htmlFor="subclass-level">
                    {t('subclasses.levelLabel')}
                </Label>
                <Input
                    id="subclass-level"
                    type="number"
                    min={1}
                    max={MAX_CLASS_LEVEL}
                    value={data.subclassLevel ?? ''}
                    onChange={(e) =>
                        set((prev) => ({
                            ...prev,
                            subclassLevel:
                                e.target.value === ''
                                    ? null
                                    : Number(e.target.value),
                        }))
                    }
                    className="w-24"
                />
                <p className="text-xs text-hud-muted">
                    {t('subclasses.srdNote')}
                </p>
            </div>

            <div className="ds-list-grid">
                {data.subclasses.map((subclass) => (
                    <SubclassSection
                        key={subclass.id}
                        campaignId={campaignId}
                        subclass={subclass}
                        classColumns={data.columns ?? []}
                        actions={{ patch: patchSubclass, remove, report }}
                    />
                ))}
            </div>

            <Button type="button" variant="outline" size="sm" onClick={add}>
                <Plus className="h-4 w-4" />
                {t('subclasses.add')}
            </Button>
        </div>
    );
}
