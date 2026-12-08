import type { MushinBridge } from '../../electron/preload';

declare global {
  interface Window {
    mushin?: MushinBridge;
  }
}

export {};
