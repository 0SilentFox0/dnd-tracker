'use client';

import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';

interface ZoneToggleProps {
    id: string;
    checked: boolean;
    label: string;
    onChange: (on: boolean) => void;
}

export function ZoneToggle({ id, checked, label, onChange }: ZoneToggleProps) {
    return (
        <div className="col-span-6 flex items-center gap-2">
            <Switch id={id} checked={checked} onCheckedChange={onChange} />
            <Label htmlFor={id}>{label}</Label>
        </div>
    );
}
