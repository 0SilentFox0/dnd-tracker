import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export function ColorInput({
    id,
    label,
    value,
    onChange,
}: {
    id: string;
    label: string;
    value: string;
    onChange: (hex: string) => void;
}) {
    return (
        <div className="flex items-center gap-2">
            <Input
                id={id}
                type="color"
                value={value}
                onChange={(e) => onChange(e.target.value)}
                className="h-9 w-12 shrink-0 p-0.5"
            />
            <Label htmlFor={id} className="mb-0 text-sm text-hud-muted">
                {label}
            </Label>
        </div>
    );
}
