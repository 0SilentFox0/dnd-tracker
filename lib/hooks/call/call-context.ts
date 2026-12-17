'use client';

import { createContext, useContext } from 'react';

import type {
    CallAvailability,
    CallLeaveReason,
    CallPresence,
    CallStatus,
} from '@/types/call';

export type CallControls = {
    availability: CallAvailability | null;
    status: CallStatus;
    video: boolean;
    join(opts?: { ready?: Promise<unknown> }): void;
    leave(reason?: CallLeaveReason): void;
    toggleMic(): void;
    toggleCamera(): void;
};

export const EMPTY_PRESENCE: CallPresence = {
    participants: 0,
    speaking: false,
    micOn: false,
    cameraOn: false,
};

const noop = () => {};

const DEFAULT_CONTROLS: CallControls = {
    availability: null,
    status: 'idle',
    video: false,
    join: noop,
    leave: noop,
    toggleMic: noop,
    toggleCamera: noop,
};

export const CallControlsContext = createContext<CallControls>(DEFAULT_CONTROLS);

export const CallPresenceContext = createContext<CallPresence>(EMPTY_PRESENCE);

export const useCall = (): CallControls => useContext(CallControlsContext);

export const useCallPresence = (): CallPresence =>
    useContext(CallPresenceContext);
