/// <reference types="vite/client" />

interface LumaDevice {
  id: string;
  provider?: "sonix" | "attackshark" | "openrgb";
  openRgbIndex: number;
  name: string;
  type: string;
  description: string;
  location: string;
  serial: string;
  modes: string[];
  zones: string[];
  leds: number;
  online: boolean;
  demo: boolean;
  protocol?: string;
  vendorAppOpen?: boolean;
}

interface LumaSystemStatus {
  connected: boolean;
  executable: string | null;
  version: string | null;
  provider?:
    | "sonix"
    | "attackshark"
    | "openrgb"
    | "sonix+attackshark"
    | "sonix+openrgb"
    | "attackshark+openrgb"
    | "sonix+attackshark+openrgb"
    | "demo";
  providerLabel?: string;
  controller?: string | null;
  vendorAppOpen?: boolean;
  attackSharkAppOpen?: boolean;
  attackSharkDetected?: boolean;
  protocolTested?: boolean;
  demo: boolean;
}

interface Window {
  luma?: {
    getSystemStatus: () => Promise<LumaSystemStatus>;
    scanDevices: () => Promise<{
      connected: boolean;
      demo: boolean;
      devices: LumaDevice[];
      error: string | null;
    }>;
    chooseOpenRgb: () => Promise<{
      canceled: boolean;
      ok?: boolean;
      executable?: string;
      error?: string;
    }>;
    clearOpenRgbPath: () => Promise<{ ok: boolean }>;
    openDownload: () => Promise<{ ok: boolean }>;
    testSonix: () => Promise<{
      ok: boolean;
      action: string;
      message: string;
      devices: number;
      vendorAppOpen: boolean;
      transfers?: Array<{
        command: string;
        written: number;
        read: number;
        response: string;
      }>;
    }>;
    closeSonix: () => Promise<{ ok: boolean }>;
    applyLighting: (payload: unknown) => Promise<{
      ok: boolean;
      demo: boolean;
      applied: number;
      provider?: string;
    }>;
    getStartup: () => Promise<boolean>;
    setStartup: (enabled: boolean) => Promise<boolean>;
    minimize: () => void;
    maximize: () => void;
    close: () => void;
  };
}
