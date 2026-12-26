import { AudioDock } from '@/components/audio/AudioDock';

export function AudioBlock() {
    return (
        <div className="pointer-events-auto flex justify-end empty:hidden">
            <AudioDock placement="corner" />
        </div>
    );
}
