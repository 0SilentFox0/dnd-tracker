import { TurnTimerBar } from '@/components/battle/hud';

export function TimerBlock() {
    return (
        <div className="pointer-events-auto w-full px-2 empty:hidden [&>*]:mt-0">
            <TurnTimerBar />
        </div>
    );
}
