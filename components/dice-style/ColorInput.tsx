import { DieOutline } from './DieOutline';

import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { DiceFaceKey } from '@/types/dice-style';

export function ColorInput({
    id,
    label,
    value,
    onChange,
    sides,
}: {
    id: string;
    label: string;
    value: string;
    onChange: (hex: string) => void;
    sides?: DiceFaceKey;
}) {
    return (
        <div className="flex items-center gap-2">
            <span
                style={{ backgroundColor: value }}
                className="relative flex size-10 shrink-0 items-center justify-center rounded-full border border-hud-line ring-1 ring-hud-line ring-offset-2 ring-offset-hud-panel focus-within:ring-hud-accent"
            >
                {sides && (
                    <DieOutline
                        sides={sides}
                        className="pointer-events-none size-5 text-white mix-blend-difference"
                    />
                )}
                <Input
                    id={id}
                    type="color"
                    value={value}
                    onChange={(e) => onChange(e.target.value)}
                    className="absolute inset-0 size-full cursor-pointer rounded-full border-0 p-0 opacity-0"
                />
            </span>
            <Label htmlFor={id} className="hud-sc mb-0 text-sm text-hud-muted">
                {label}
            </Label>
        </div>
    );
}
