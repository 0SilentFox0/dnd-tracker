import { DieOutline } from './DieOutline';

import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { DiceFaceKey } from '@/types/media/dice-style';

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
        <div className="flex items-center gap-3">
            <span className="relative flex size-12 shrink-0 items-center justify-center rounded-full border border-hud-accent-2 bg-hud-inset focus-within:ring-2 focus-within:ring-hud-accent">
                {sides ? (
                    <>
                        <DieOutline
                            sides={sides}
                            className="pointer-events-none size-6 text-hud-accent-fg"
                        />
                        <span
                            aria-hidden
                            style={{ backgroundColor: value }}
                            className="pointer-events-none absolute -right-0.5 -bottom-0.5 size-4 rounded-full border-2 border-hud-panel ring-1 ring-hud-accent-2"
                        />
                    </>
                ) : (
                    <span
                        aria-hidden
                        style={{ backgroundColor: value }}
                        className="pointer-events-none size-7 rounded-full"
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
            <Label
                htmlFor={id}
                className="hud-sc mb-0 text-sm text-hud-accent-fg/80"
            >
                {label}
            </Label>
        </div>
    );
}
