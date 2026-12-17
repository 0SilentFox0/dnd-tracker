'use client';

import { createContext, useContext } from 'react';

import type {
    CallAvailability,
    CallCameraFeeds,
    CallLeaveReason,
    CallPresence,
    CallStatus,
    CallToken,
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
    lastSpeechAt: 0,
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

export type CallBridge = {
    setPresence(next: CallPresence): void;
    setStatus(next: Exclude<CallStatus, 'idle'>): void;
    setCameras(next: CallCameraFeeds): void;
    register(handlers: { toggleMic(): void; toggleCamera(): void }): void;
    onDisconnected(reason: CallLeaveReason): void;
};

export type CallSession = {
    campaignId: string;
    isDM: boolean;
    room: { token: CallToken; micTrack: MediaStreamTrack | null } | null;
    bridge: CallBridge;
};

const NOOP_BRIDGE: CallBridge = {
    setPresence: noop,
    setStatus: noop,
    setCameras: noop,
    register: noop,
    onDisconnected: noop,
};

export const CallSessionContext = createContext<CallSession>({
    campaignId: '',
    isDM: false,
    room: null,
    bridge: NOOP_BRIDGE,
});

export const useCallSession = (): CallSession =>
    useContext(CallSessionContext);

export const NO_CAMERAS: CallCameraFeeds = new Map();

export const CallCamerasContext = createContext<CallCameraFeeds>(NO_CAMERAS);
