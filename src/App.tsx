import {
  Activity,
  AppWindow,
  ArrowLeftRight,
  BellRing,
  Blend,
  ChevronDown,
  ChevronRight,
  CirclePower,
  Clock3,
  Download,
  Gauge,
  HeartPulse,
  Keyboard,
  Layers3,
  Lightbulb,
  Link2,
  LoaderCircle,
  Maximize2,
  Menu,
  Minimize2,
  MonitorCog,
  MoonStar,
  MoreHorizontal,
  Music2,
  Palette,
  Play,
  Plus,
  Power,
  RefreshCw,
  Save,
  ScanLine,
  Settings2,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  SunMedium,
  Trash2,
  Usb,
  Unplug,
  Volume2,
  Waves,
  X,
  Zap,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

type View = "studio" | "devices" | "profiles" | "schedule" | "settings";
type StudioScope = "motherboard" | "keyboard" | "sync";

type LightingState = {
  power: boolean;
  effect: string;
  primary: string;
  secondary: string;
  brightness: number;
  speed: number;
  direction: "left" | "right";
  musicSensitivity: number;
  musicStyle: "bass" | "pulse" | "spectrum";
};

type SavedProfile = LightingState & {
  id: string;
  name: string;
  updatedAt: string;
};

type Schedule = {
  id: string;
  time: string;
  profileId: string;
  days: number[];
  enabled: boolean;
};

type Toast = {
  id: number;
  title: string;
  message: string;
  tone: "success" | "warning" | "danger";
};

const EFFECTS = [
  { id: "static", name: "Cor fixa", icon: Lightbulb, description: "Uma cor uniforme", aliases: ["static", "direct"] },
  { id: "breathing", name: "Respiração", icon: Activity, description: "Pulso suave", aliases: ["breathing", "pulse"] },
  { id: "rainbow", name: "Arco-íris", icon: Sparkles, description: "Ciclo completo", aliases: ["rainbow", "spectrum cycle", "color cycle"] },
  { id: "wave", name: "Onda", icon: Waves, description: "Movimento contínuo", aliases: ["wave", "spectrum wave"] },
  { id: "ripple", name: "Ondulação", icon: Waves, description: "Círculos a partir das teclas", aliases: ["ripple"] },
  { id: "starlight", name: "Estrelas", icon: Sparkles, description: "Pontos luminosos aleatórios", aliases: ["starlight", "raindrop"] },
  { id: "sine", name: "Onda senoidal", icon: Activity, description: "Fluxo suave entre fileiras", aliases: ["sine wave", "sine"] },
  { id: "meteor", name: "Meteoro", icon: Zap, description: "Rastro rápido pelo teclado", aliases: ["meteor"] },
  { id: "music", name: "Ritmo musical", icon: Music2, description: "Pulsa com o som", aliases: ["music", "music rhythm", "audio"] },
  { id: "reactive", name: "Reativo", icon: Zap, description: "Responde às teclas", aliases: ["reactive", "keypress"] },
  { id: "marquee", name: "Marquee", icon: ArrowLeftRight, description: "Corrida direcional", aliases: ["marquee"] },
  { id: "heartbeat", name: "Batimento", icon: HeartPulse, description: "Pulso em dois tempos", aliases: ["heartbeat", "heart beating"] },
  { id: "gradient", name: "Gradiente", icon: Blend, description: "Mistura duas cores", aliases: ["direct", "static"] },
];

const COLOR_SWATCHES = [
  "#A8FF35",
  "#00E5FF",
  "#7C5CFC",
  "#FF4ECD",
  "#FF405D",
  "#FF9D2E",
  "#FFFFFF",
  "#238BFF",
];

const COLOR_PALETTES = [
  { id: "neon", name: "Neon", primary: "#00E5FF", secondary: "#FF4ECD" },
  { id: "cyber", name: "Cyber", primary: "#A8FF35", secondary: "#7C5CFC" },
  { id: "fire", name: "Fogo", primary: "#FF405D", secondary: "#FF9D2E" },
  { id: "ice", name: "Gelo", primary: "#C7E6FF", secondary: "#238BFF" },
  { id: "synth", name: "Synthwave", primary: "#7C5CFC", secondary: "#FF4ECD" },
  { id: "brazil", name: "Brasil", primary: "#35E06F", secondary: "#FFD43B" },
];

const DEFAULT_STATE: LightingState = {
  power: true,
  effect: "rainbow",
  primary: "#A8FF35",
  secondary: "#7C5CFC",
  brightness: 82,
  speed: 54,
  direction: "left",
  musicSensitivity: 72,
  musicStyle: "spectrum",
};

const DEFAULT_SCOPED_STATES: Record<StudioScope, LightingState> = {
  motherboard: {
    ...DEFAULT_STATE,
    effect: "rainbow",
    primary: "#00E5FF",
    secondary: "#7C5CFC",
  },
  keyboard: {
    ...DEFAULT_STATE,
    effect: "reactive",
    primary: "#A8FF35",
    secondary: "#00E5FF",
    brightness: 100,
  },
  sync: {
    ...DEFAULT_STATE,
    effect: "music",
    primary: "#00E5FF",
    secondary: "#FF4ECD",
    brightness: 88,
    musicSensitivity: 76,
  },
};

const DEFAULT_PROFILES: SavedProfile[] = [
  {
    id: "gaming",
    name: "Gaming",
    power: true,
    effect: "reactive",
    primary: "#A8FF35",
    secondary: "#00E5FF",
    brightness: 100,
    speed: 68,
    direction: "left",
    musicSensitivity: 78,
    musicStyle: "pulse",
    updatedAt: "Perfil inicial",
  },
  {
    id: "music",
    name: "Música",
    power: true,
    effect: "music",
    primary: "#00E5FF",
    secondary: "#FF4ECD",
    brightness: 88,
    speed: 60,
    direction: "left",
    musicSensitivity: 76,
    musicStyle: "spectrum",
    updatedAt: "Perfil inicial",
  },
  {
    id: "focus",
    name: "Foco",
    power: true,
    effect: "static",
    primary: "#C7E6FF",
    secondary: "#238BFF",
    brightness: 42,
    speed: 20,
    direction: "left",
    musicSensitivity: 45,
    musicStyle: "bass",
    updatedAt: "Perfil inicial",
  },
  {
    id: "night",
    name: "Noturno",
    power: true,
    effect: "breathing",
    primary: "#7C5CFC",
    secondary: "#FF4ECD",
    brightness: 24,
    speed: 28,
    direction: "left",
    musicSensitivity: 36,
    musicStyle: "spectrum",
    updatedAt: "Perfil inicial",
  },
];

const NAV_ITEMS = [
  { id: "studio" as View, label: "Estúdio", icon: SlidersHorizontal },
  { id: "devices" as View, label: "Dispositivos", icon: Layers3 },
  { id: "profiles" as View, label: "Meus perfis", icon: Palette },
  { id: "schedule" as View, label: "Agendamentos", icon: Clock3 },
];

const mockDevices: LumaDevice[] = [
  {
    id: "demo-mainboard",
    openRgbIndex: 0,
    name: "Controlador ARGB da placa-mãe",
    type: "Motherboard",
    description: "Headers ARGB 5V — demonstração",
    location: "JARGB / ADD_GEN2",
    serial: "MODO-DEMO",
    modes: ["Static", "Breathing", "Rainbow", "Color Cycle", "Wave", "Music"],
    zones: ["Gabinete", "Fans frontais", "Water cooler"],
    leds: 48,
    online: true,
    demo: true,
  },
  {
    id: "demo-keyboard",
    openRgbIndex: 1,
    name: "Teclado RGB compatível",
    type: "Keyboard",
    description: "Iluminação por tecla — demonstração",
    location: "USB",
    serial: "MODO-DEMO",
    modes: ["Static", "Breathing", "Rainbow", "Wave", "Reactive", "Music"],
    zones: ["Todas as teclas", "WASD", "Numpad"],
    leds: 104,
    online: true,
    demo: true,
  },
];

const fallbackApi = {
  getSystemStatus: async (): Promise<LumaSystemStatus> => ({
    connected: false,
    executable: null,
    version: null,
    provider: "demo",
    providerLabel: "Demonstração",
    controller: null,
    vendorAppOpen: false,
    attackSharkAppOpen: false,
    attackSharkDetected: false,
    protocolTested: false,
    demo: true,
  }),
  scanDevices: async () => ({
    connected: false,
    demo: true,
    devices: mockDevices,
    error: null,
  }),
  chooseOpenRgb: async (): Promise<{
    canceled: boolean;
    ok?: boolean;
    executable?: string;
    error?: string;
  }> => ({ canceled: true }),
  clearOpenRgbPath: async () => ({ ok: true }),
  openDownload: async () => ({ ok: true }),
  testSonix: async () => ({
    ok: false,
    action: "self-test",
    message: "Driver SONIX indisponível no navegador.",
    devices: 0,
    vendorAppOpen: false,
  }),
  closeSonix: async () => ({ ok: true }),
  applyLighting: async () => {
    await new Promise((resolve) => setTimeout(resolve, 350));
    return { ok: true, demo: true, applied: 2, provider: "demo" };
  },
  getStartup: async () => false,
  setStartup: async (enabled: boolean) => enabled,
  minimize: () => undefined,
  maximize: () => undefined,
  close: () => undefined,
};

const api = window.luma ?? fallbackApi;

function getStored<T>(key: string, fallback: T): T {
  try {
    const value = localStorage.getItem(key);
    return value ? (JSON.parse(value) as T) : fallback;
  } catch {
    return fallback;
  }
}

function matchMode(device: LumaDevice, effectId: string) {
  const effect = EFFECTS.find((item) => item.id === effectId) ?? EFFECTS[0];
  for (const alias of effect.aliases) {
    const found = device.modes.find((mode) => mode.toLowerCase() === alias);
    if (found) return found;
  }
  for (const alias of effect.aliases) {
    const found = device.modes.find((mode) => mode.toLowerCase().includes(alias));
    if (found) return found;
  }
  return device.modes.find((mode) => mode.toLowerCase() === "static") ?? device.modes[0] ?? "static";
}

function iconForDevice(type: string) {
  return type.toLowerCase().includes("keyboard") ? Keyboard : MonitorCog;
}

function timeLabel(date = new Date()) {
  return new Intl.DateTimeFormat("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export default function App() {
  const [view, setView] = useState<View>("studio");
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [studioScope, setStudioScope] = useState<StudioScope>(() =>
    getStored<StudioScope>("luma-studio-scope", "sync"),
  );
  const [scopedLighting, setScopedLighting] = useState<Record<StudioScope, LightingState>>(() => {
    const legacy = {
      ...DEFAULT_STATE,
      ...getStored("luma-lighting", DEFAULT_STATE),
    };
    const stored = getStored<Partial<Record<StudioScope, LightingState>>>(
      "luma-lighting-scoped",
      {},
    );
    return {
      motherboard: {
        ...DEFAULT_SCOPED_STATES.motherboard,
        ...(stored.motherboard ?? legacy),
      },
      keyboard: {
        ...DEFAULT_SCOPED_STATES.keyboard,
        ...(stored.keyboard ?? legacy),
      },
      sync: {
        ...DEFAULT_SCOPED_STATES.sync,
        ...(stored.sync ?? legacy),
      },
    };
  });
  const lighting = scopedLighting[studioScope];
  const setLighting = useCallback(
    (next: LightingState | ((current: LightingState) => LightingState)) => {
      setScopedLighting((current) => {
        const currentLighting = current[studioScope];
        const nextLighting =
          typeof next === "function" ? next(currentLighting) : next;
        return { ...current, [studioScope]: nextLighting };
      });
    },
    [studioScope],
  );
  const [devices, setDevices] = useState<LumaDevice[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [zoneSelection, setZoneSelection] = useState<Record<string, number>>({});
  const [system, setSystem] = useState<LumaSystemStatus>({
    connected: false,
    executable: null,
    version: null,
    provider: "demo",
    providerLabel: "Demonstração",
    controller: null,
    vendorAppOpen: false,
    attackSharkAppOpen: false,
    attackSharkDetected: false,
    protocolTested: false,
    demo: true,
  });
  const [profiles, setProfiles] = useState<SavedProfile[]>(() =>
    getStored("luma-profiles", DEFAULT_PROFILES).map((profile) => ({
      ...DEFAULT_STATE,
      ...profile,
    })),
  );
  const [schedules, setSchedules] = useState<Schedule[]>(() =>
    getStored("luma-schedules", []),
  );
  const [startup, setStartup] = useState(false);
  const [scanning, setScanning] = useState(true);
  const [testingHardware, setTestingHardware] = useState(false);
  const [applying, setApplying] = useState(false);
  const [profileModal, setProfileModal] = useState(false);
  const [profileName, setProfileName] = useState("");
  const [scheduleModal, setScheduleModal] = useState(false);
  const [scheduleDraft, setScheduleDraft] = useState({
    time: "20:00",
    profileId: DEFAULT_PROFILES[0].id,
    days: [0, 1, 2, 3, 4, 5, 6],
  });
  const [toasts, setToasts] = useState<Toast[]>([]);
  const lastScheduleRun = useRef("");

  const notify = useCallback((title: string, message: string, tone: Toast["tone"] = "success") => {
    const id = Date.now();
    setToasts((current) => [...current, { id, title, message, tone }]);
    window.setTimeout(() => {
      setToasts((current) => current.filter((toast) => toast.id !== id));
    }, 3800);
  }, []);

  const scan = useCallback(
    async (showToast = false) => {
      setScanning(true);
      try {
        const [nextSystem, result] = await Promise.all([
          api.getSystemStatus(),
          api.scanDevices(),
        ]);
        setSystem(nextSystem);
        setDevices(result.devices);
        setSelectedIds((current) => {
          const valid = current.filter((id) => result.devices.some((device) => device.id === id));
          return valid.length ? valid : result.devices.map((device) => device.id);
        });
        if (result.error) notify("Não foi possível concluir a busca", result.error, "warning");
        if (showToast && !result.error) {
          notify(
            result.demo ? "Demonstração atualizada" : "Busca concluída",
            result.demo
              ? "Os dispositivos de exemplo estão prontos para testar."
              : `${result.devices.length} dispositivo(s) encontrado(s).`,
          );
        }
      } catch (error) {
        notify("Erro ao buscar dispositivos", String(error), "danger");
      } finally {
        setScanning(false);
      }
    },
    [notify],
  );

  useEffect(() => {
    void scan();
    void api.getStartup().then(setStartup);
  }, [scan]);

  useEffect(() => {
    localStorage.setItem("luma-lighting-scoped", JSON.stringify(scopedLighting));
  }, [scopedLighting]);

  useEffect(() => {
    localStorage.setItem("luma-studio-scope", JSON.stringify(studioScope));
  }, [studioScope]);

  useEffect(() => {
    localStorage.setItem("luma-profiles", JSON.stringify(profiles));
  }, [profiles]);

  useEffect(() => {
    localStorage.setItem("luma-schedules", JSON.stringify(schedules));
  }, [schedules]);

  const activeEffect = useMemo(
    () => EFFECTS.find((effect) => effect.id === lighting.effect) ?? EFFECTS[0],
    [lighting.effect],
  );

  const scopedDevices = useMemo(
    () =>
      devices.filter((device) => {
        const type = device.type.toLowerCase();
        const isMotherboard =
          device.provider === "sonix" || type.includes("motherboard");
        const isKeyboard =
          device.provider === "attackshark" || type.includes("keyboard");
        if (studioScope === "motherboard") return isMotherboard;
        if (studioScope === "keyboard") return isKeyboard;
        return isMotherboard || isKeyboard;
      }),
    [devices, studioScope],
  );

  const selectedDevices = useMemo(
    () => scopedDevices.filter((device) => selectedIds.includes(device.id)),
    [scopedDevices, selectedIds],
  );

  const applyCurrent = useCallback(
    async (state = lighting, scheduledName?: string) => {
      if (!selectedDevices.length) {
        notify(
          "Nenhum dispositivo nesta aba",
          "Conecte ou marque ao menos um dispositivo compatível com esta área.",
          "warning",
        );
        return;
      }
      setApplying(true);
      try {
        const result = await api.applyLighting({
          ...state,
          color: state.primary,
          colors: ["gradient", "wave", "marquee", "music"].includes(state.effect)
            ? [state.primary, state.secondary]
            : [state.primary],
          devices: selectedDevices.map((device) => ({
            id: device.id,
            provider: device.provider,
            openRgbIndex: device.openRgbIndex,
            zoneIndex: zoneSelection[device.id] ?? -1,
            mode: matchMode(device, state.effect),
          })),
        });
        notify(
          scheduledName ? "Agendamento executado" : "Iluminação aplicada",
          result.demo
            ? `${scheduledName ? `${scheduledName}: ` : ""}prévia aplicada em modo demonstração.`
            : result.provider === "sonix"
              ? "Comando confirmado pela SOYO B550M via driver SONIX."
              : result.provider === "attackshark"
                ? "Comando enviado ao Attack Shark K86 via HID."
                : result.provider === "sonix+attackshark"
                  ? "SOYO B550M e Attack Shark K86 foram sincronizados."
              : `${selectedDevices.length} dispositivo(s) atualizado(s).`,
          result.demo ? "warning" : "success",
        );
      } catch (error) {
        notify("Falha ao aplicar", String(error), "danger");
      } finally {
        setApplying(false);
      }
    },
    [lighting, notify, selectedDevices, zoneSelection],
  );

  useEffect(() => {
    const runDueSchedules = () => {
      const now = new Date();
      const key = `${now.toDateString()}-${now.getHours()}:${now.getMinutes()}`;
      if (lastScheduleRun.current === key) return;
      const currentTime = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
      const due = schedules.find(
        (schedule) =>
          schedule.enabled &&
          schedule.time === currentTime &&
          schedule.days.includes(now.getDay()),
      );
      if (!due) return;
      const profile = profiles.find((item) => item.id === due.profileId);
      if (!profile) return;
      lastScheduleRun.current = key;
      setLighting(profile);
      void applyCurrent(profile, profile.name);
    };
    runDueSchedules();
    const interval = window.setInterval(runDueSchedules, 30000);
    return () => window.clearInterval(interval);
  }, [applyCurrent, profiles, schedules]);

  const setLightingValue = <K extends keyof LightingState>(key: K, value: LightingState[K]) => {
    setLighting((current) => ({ ...current, [key]: value }));
  };

  const toggleDevice = (id: string) => {
    setSelectedIds((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
    );
  };

  const applyProfile = (profile: SavedProfile) => {
    setLighting(profile);
    setView("studio");
    void applyCurrent(profile);
  };

  const saveProfile = () => {
    const name = profileName.trim();
    if (!name) return;
    setProfiles((current) => [
      ...current,
      {
        ...lighting,
        id: `profile-${Date.now()}`,
        name,
        updatedAt: `Salvo às ${timeLabel()}`,
      },
    ]);
    setProfileName("");
    setProfileModal(false);
    notify("Perfil salvo", `${name} foi adicionado aos seus perfis.`);
  };

  const addSchedule = () => {
    setSchedules((current) => [
      ...current,
      {
        id: `schedule-${Date.now()}`,
        time: scheduleDraft.time,
        profileId: scheduleDraft.profileId,
        days: scheduleDraft.days,
        enabled: true,
      },
    ]);
    setScheduleModal(false);
    notify("Agendamento criado", "A cena será aplicada enquanto o Luma estiver aberto.");
  };

  const chooseOpenRgb = async () => {
    const result = await api.chooseOpenRgb();
    if (result.error) {
      notify("Arquivo inválido", result.error, "danger");
      return;
    }
    if (result.ok) {
      notify("OpenRGB conectado", "Agora vou buscar os dispositivos compatíveis.");
      await scan();
    }
  };

  const testHardware = async () => {
    setTestingHardware(true);
    try {
      const result = await api.testSonix();
      notify(
        result.ok ? "Teste USB aprovado" : "Teste USB não concluído",
        result.message,
        result.ok ? "success" : "warning",
      );
      await scan();
    } catch (error) {
      notify("Falha no diagnóstico", String(error), "danger");
    } finally {
      setTestingHardware(false);
    }
  };

  const closeVendorApp = async () => {
    try {
      await api.closeSonix();
      notify("SONIX fechado", "A controladora foi liberada para o Luma.");
      await scan();
    } catch (error) {
      notify("Não foi possível fechar o SONIX", String(error), "danger");
    }
  };

  return (
    <div
      className="app-shell"
      style={
        {
          "--primary": lighting.primary,
          "--secondary": lighting.secondary,
          "--brightness": lighting.power ? lighting.brightness / 100 : 0,
          "--effect-speed": `${Math.max(
            0.65,
            8 - (lighting.effect === "music" ? lighting.musicSensitivity : lighting.speed) * 0.065,
          )}s`,
        } as React.CSSProperties
      }
    >
      <TitleBar />

      <div className="workspace">
        <aside className={`sidebar ${sidebarOpen ? "" : "sidebar-collapsed"}`}>
          <div className="brand">
            <div className="brand-mark">
              <Zap size={18} strokeWidth={2.6} />
            </div>
            <div className="brand-copy">
              <strong>LUMA</strong>
              <span>RGB STUDIO</span>
            </div>
          </div>

          <nav className="main-nav" aria-label="Navegação principal">
            <p className="nav-eyebrow">CONTROLE</p>
            {NAV_ITEMS.map((item) => (
              <button
                className={`nav-item ${view === item.id ? "active" : ""}`}
                key={item.id}
                onClick={() => setView(item.id)}
                title={item.label}
              >
                <item.icon size={19} />
                <span>{item.label}</span>
                {item.id === "devices" && devices.length > 0 && (
                  <span className="nav-count">{devices.length}</span>
                )}
              </button>
            ))}
          </nav>

          <div className="sidebar-bottom">
            <button
              className={`nav-item ${view === "settings" ? "active" : ""}`}
              onClick={() => setView("settings")}
            >
              <Settings2 size={19} />
              <span>Configurações</span>
            </button>
            <div className={`connection-mini ${system.connected ? "online" : ""}`}>
              <span className="connection-dot" />
              <div>
                <strong>{system.connected ? system.providerLabel ?? "Hardware conectado" : "Modo demonstração"}</strong>
                <span>
                  {system.connected
                    ? system.controller ?? `${devices.length} dispositivo(s)`
                    : "Hardware não conectado"}
                </span>
              </div>
            </div>
          </div>
        </aside>

        <main className="main-area">
          <header className="page-header">
            <div className="page-title-row">
              <button
                className="icon-button menu-button"
                onClick={() => setSidebarOpen((current) => !current)}
                aria-label="Alternar menu"
              >
                <Menu size={20} />
              </button>
              <div>
                <span className="breadcrumb">LUMA / {view === "studio" ? "CONTROLE" : view.toUpperCase()}</span>
                <h1>{pageTitle(view)}</h1>
              </div>
            </div>
            <div className="header-actions">
              <button
                className={`power-button ${lighting.power ? "on" : ""}`}
                onClick={() => setLightingValue("power", !lighting.power)}
              >
                <Power size={18} />
                <span>{lighting.power ? "Iluminação ligada" : "Iluminação desligada"}</span>
              </button>
              <button
                className="primary-button"
                onClick={() => void applyCurrent()}
                disabled={applying || scanning}
              >
                {applying ? <LoaderCircle className="spin" size={18} /> : <Play size={17} fill="currentColor" />}
                {applying ? "Aplicando..." : "Aplicar agora"}
              </button>
            </div>
          </header>

          <div className="content-scroll">
            {!system.connected && view !== "settings" && (
              <DemoBanner onChoose={chooseOpenRgb} onDownload={() => void api.openDownload()} />
            )}
            {system.vendorAppOpen && view !== "settings" && (
              <SonixConflictBanner onCloseVendor={() => void closeVendorApp()} />
            )}
            {system.attackSharkAppOpen && view !== "settings" && (
              <AttackSharkConflictBanner />
            )}

            {view === "studio" && (
              <StudioView
                scope={studioScope}
                onScopeChange={setStudioScope}
                lighting={lighting}
                activeEffect={activeEffect}
                devices={scopedDevices}
                selectedIds={selectedIds}
                zoneSelection={zoneSelection}
                scanning={scanning}
                onChange={setLightingValue}
                onToggleDevice={toggleDevice}
                onZoneChange={(id, index) =>
                  setZoneSelection((current) => ({ ...current, [id]: index }))
                }
                onScan={() => void scan(true)}
                onSave={() => setProfileModal(true)}
              />
            )}

            {view === "devices" && (
              <DevicesView
                devices={devices}
                selectedIds={selectedIds}
                zoneSelection={zoneSelection}
                scanning={scanning}
                onToggle={toggleDevice}
                onZoneChange={(id, index) =>
                  setZoneSelection((current) => ({ ...current, [id]: index }))
                }
                onScan={() => void scan(true)}
              />
            )}

            {view === "profiles" && (
              <ProfilesView
                profiles={profiles}
                onApply={applyProfile}
                onCreate={() => setProfileModal(true)}
                onDelete={(id) => {
                  setProfiles((current) => current.filter((profile) => profile.id !== id));
                  notify("Perfil removido", "O perfil foi excluído deste computador.", "warning");
                }}
              />
            )}

            {view === "schedule" && (
              <SchedulesView
                schedules={schedules}
                profiles={profiles}
                onCreate={() => {
                  setScheduleDraft((current) => ({
                    ...current,
                    profileId: profiles[0]?.id ?? "",
                  }));
                  setScheduleModal(true);
                }}
                onToggle={(id) =>
                  setSchedules((current) =>
                    current.map((schedule) =>
                      schedule.id === id ? { ...schedule, enabled: !schedule.enabled } : schedule,
                    ),
                  )
                }
                onDelete={(id) =>
                  setSchedules((current) => current.filter((schedule) => schedule.id !== id))
                }
              />
            )}

            {view === "settings" && (
              <SettingsView
                system={system}
                startup={startup}
                scanning={scanning}
                testingHardware={testingHardware}
                onChoose={chooseOpenRgb}
                onDownload={() => void api.openDownload()}
                onScan={() => void scan(true)}
                onTest={() => void testHardware()}
                onCloseVendor={() => void closeVendorApp()}
                onStartup={async (enabled) => {
                  const applied = await api.setStartup(enabled);
                  setStartup(applied);
                  notify(
                    applied ? "Inicialização ativada" : "Inicialização desativada",
                    applied
                      ? "O Luma vai iniciar quando você entrar no Windows."
                      : "O Luma não iniciará mais com o Windows.",
                  );
                }}
              />
            )}
          </div>
        </main>
      </div>

      {profileModal && (
        <Modal title="Salvar configuração como perfil" onClose={() => setProfileModal(false)}>
          <label className="field">
            <span>Nome do perfil</span>
            <input
              autoFocus
              value={profileName}
              onChange={(event) => setProfileName(event.target.value)}
              placeholder="Ex.: Sessão noturna"
              onKeyDown={(event) => {
                if (event.key === "Enter") saveProfile();
              }}
            />
          </label>
          <div className="profile-preview-line">
            <span
              className="profile-color-preview"
              style={{ background: `linear-gradient(135deg, ${lighting.primary}, ${lighting.secondary})` }}
            />
            <div>
              <strong>{activeEffect.name}</strong>
              <span>
                {lighting.brightness}% de brilho ·{" "}
                {lighting.effect === "music"
                  ? `${lighting.musicSensitivity}% de sensibilidade`
                  : `${lighting.speed}% de velocidade`}
              </span>
            </div>
          </div>
          <div className="modal-actions">
            <button className="secondary-button" onClick={() => setProfileModal(false)}>
              Cancelar
            </button>
            <button className="primary-button" onClick={saveProfile} disabled={!profileName.trim()}>
              <Save size={17} />
              Salvar perfil
            </button>
          </div>
        </Modal>
      )}

      {scheduleModal && (
        <ScheduleModal
          draft={scheduleDraft}
          profiles={profiles}
          onChange={setScheduleDraft}
          onClose={() => setScheduleModal(false)}
          onSave={addSchedule}
        />
      )}

      <div className="toast-stack" aria-live="polite">
        {toasts.map((toast) => (
          <div className={`toast ${toast.tone}`} key={toast.id}>
            <span className="toast-icon">
              {toast.tone === "success" ? <Zap size={16} /> : <BellRing size={16} />}
            </span>
            <div>
              <strong>{toast.title}</strong>
              <p>{toast.message}</p>
            </div>
            <button onClick={() => setToasts((current) => current.filter((item) => item.id !== toast.id))}>
              <X size={15} />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

function TitleBar() {
  return (
    <div className="titlebar">
      <div className="titlebar-drag">
        <span className="titlebar-dot" />
        <span>Luma RGB Studio</span>
      </div>
      <div className="window-controls">
        <button onClick={() => api.minimize()} aria-label="Minimizar">
          <Minimize2 size={14} />
        </button>
        <button onClick={() => api.maximize()} aria-label="Maximizar">
          <Maximize2 size={13} />
        </button>
        <button className="close-window" onClick={() => api.close()} aria-label="Fechar">
          <X size={15} />
        </button>
      </div>
    </div>
  );
}

function DemoBanner({
  onChoose,
  onDownload,
}: {
  onChoose: () => void;
  onDownload: () => void;
}) {
  return (
    <section className="demo-banner">
      <div className="demo-banner-icon">
        <Unplug size={21} />
      </div>
      <div className="demo-banner-copy">
        <strong>Você está testando sem alterar o hardware</strong>
        <p>Conecte o OpenRGB para aplicar estas configurações na placa-mãe e no teclado.</p>
      </div>
      <div className="demo-banner-actions">
        <button className="text-button" onClick={onDownload}>
          <Download size={16} /> Baixar OpenRGB
        </button>
        <button className="secondary-button compact" onClick={onChoose}>
          <Link2 size={16} /> Localizar .exe
        </button>
      </div>
    </section>
  );
}

function SonixConflictBanner({ onCloseVendor }: { onCloseVendor: () => void }) {
  return (
    <section className="demo-banner conflict-banner">
      <div className="demo-banner-icon">
        <AppWindow size={21} />
      </div>
      <div className="demo-banner-copy">
        <strong>O Gaming Light Control está usando a placa</strong>
        <p>Feche o SONIX para o Luma assumir a controladora sem disputa pelo USB.</p>
      </div>
      <div className="demo-banner-actions">
        <button className="secondary-button compact" onClick={onCloseVendor}>
          <Power size={16} /> Fechar SONIX e liberar
        </button>
      </div>
    </section>
  );
}

function AttackSharkConflictBanner() {
  return (
    <section className="demo-banner conflict-banner keyboard-conflict-banner">
      <div className="demo-banner-icon">
        <Keyboard size={21} />
      </div>
      <div className="demo-banner-copy">
        <strong>O Attack Shark Driver v4 está usando o K86</strong>
        <p>Feche o driver pelo ícone ao lado do relógio antes de aplicar efeitos no teclado.</p>
      </div>
      <span className="conflict-status">K86 · USB 3151:4015</span>
    </section>
  );
}

type StudioProps = {
  scope: StudioScope;
  onScopeChange: (scope: StudioScope) => void;
  lighting: LightingState;
  activeEffect: (typeof EFFECTS)[number];
  devices: LumaDevice[];
  selectedIds: string[];
  zoneSelection: Record<string, number>;
  scanning: boolean;
  onChange: <K extends keyof LightingState>(key: K, value: LightingState[K]) => void;
  onToggleDevice: (id: string) => void;
  onZoneChange: (id: string, index: number) => void;
  onScan: () => void;
  onSave: () => void;
};

function StudioView({
  scope,
  onScopeChange,
  lighting,
  activeEffect,
  devices,
  selectedIds,
  zoneSelection,
  scanning,
  onChange,
  onToggleDevice,
  onZoneChange,
  onScan,
  onSave,
}: StudioProps) {
  const scopeOptions = [
    {
      id: "motherboard" as StudioScope,
      label: "Placa-mãe",
      description: "SOYO B550M e headers ARGB",
      icon: MonitorCog,
    },
    {
      id: "keyboard" as StudioScope,
      label: "Teclado",
      description: "Attack Shark K86 separado",
      icon: Keyboard,
    },
    {
      id: "sync" as StudioScope,
      label: "Sincronizado",
      description: "Placa-mãe + teclado juntos",
      icon: Link2,
    },
  ];
  const keyboardOnlyEffects = new Set(["ripple", "starlight", "sine", "meteor", "reactive"]);
  const visibleEffects =
    scope === "keyboard"
      ? EFFECTS
      : EFFECTS.filter((effect) => !keyboardOnlyEffects.has(effect.id));
  const scopeLabel =
    scope === "motherboard"
      ? "Placa-mãe"
      : scope === "keyboard"
        ? "Teclado"
        : "Placa-mãe + teclado";
  const selectedCount = devices.filter((device) => selectedIds.includes(device.id)).length;

  return (
    <div className="studio-layout">
      <section className="scope-switcher" role="tablist" aria-label="Área de controle RGB">
        {scopeOptions.map((option) => (
          <button
            key={option.id}
            type="button"
            role="tab"
            aria-selected={scope === option.id}
            className={`scope-tab ${scope === option.id ? "active" : ""}`}
            onClick={() => onScopeChange(option.id)}
          >
            <span className="scope-tab-icon"><option.icon size={20} /></span>
            <span className="scope-tab-copy">
              <strong>{option.label}</strong>
              <small>{option.description}</small>
            </span>
            <span className="scope-tab-state">{scope === option.id ? "EM CONTROLE" : "ABRIR"}</span>
          </button>
        ))}
      </section>

      <section className="preview-panel">
        <div className="panel-heading preview-heading">
          <div>
            <span className="section-kicker">PRÉVIA EM TEMPO REAL</span>
            <h2>{activeEffect.name}</h2>
          </div>
          <div className="preview-status">
            <span className="live-dot" />
            {lighting.power ? "ATIVO" : "DESLIGADO"}
          </div>
        </div>
        <div className={`rgb-stage scope-${scope} effect-${lighting.effect} ${lighting.power ? "" : "stage-off"}`}>
          <div className="ambient ambient-one" />
          <div className="ambient ambient-two" />
          {scope !== "keyboard" && <PcPreview />}
          {scope !== "motherboard" && <KeyboardPreview />}
          <div className="stage-readout">
            <span>{scopeLabel} · {activeEffect.name}</span>
            <strong>{lighting.brightness}%</strong>
            <small>BRILHO</small>
          </div>
        </div>
        <div className="preview-footer">
          <div className="color-readout">
            <span className="color-dot-large" style={{ background: lighting.primary }} />
            <div>
              <span>COR PRINCIPAL</span>
              <strong>{lighting.primary.toUpperCase()}</strong>
            </div>
          </div>
          <div className="preview-metrics">
            <span>
              {lighting.effect === "music" ? <Volume2 size={15} /> : <Gauge size={15} />}
              {lighting.effect === "music"
                ? ` Sensibilidade ${lighting.musicSensitivity}%`
                : ` Velocidade ${lighting.speed}%`}
            </span>
            <span><Layers3 size={15} /> {selectedCount}/{devices.length} nesta aba</span>
          </div>
        </div>
      </section>

      <section className="control-panel">
        <div className="panel-heading">
          <div>
            <span className="section-kicker">PERSONALIZAÇÃO</span>
            <h2>Aparência</h2>
          </div>
          <button className="icon-button" onClick={onSave} title="Salvar como perfil">
            <Save size={18} />
          </button>
        </div>

        <div className="control-section">
          <div className="control-label">
            <span>Cor principal</span>
            <code>{lighting.primary.toUpperCase()}</code>
          </div>
          <div className="swatch-row">
            {COLOR_SWATCHES.map((color) => (
              <button
                key={color}
                className={`swatch ${lighting.primary === color ? "selected" : ""}`}
                style={{ background: color }}
                onClick={() => onChange("primary", color)}
                aria-label={`Usar cor ${color}`}
              />
            ))}
            <label className="custom-color" title="Escolher outra cor">
              <Plus size={18} />
              <input
                type="color"
                value={lighting.primary}
                onChange={(event) => onChange("primary", event.target.value)}
              />
            </label>
          </div>
        </div>

        <div className="control-section compact-section">
          <div className="control-label">
            <span>Paletas rápidas</span>
            <small>Define as duas cores</small>
          </div>
          <div className="palette-presets">
            {COLOR_PALETTES.map((palette) => (
              <button
                key={palette.id}
                className="palette-preset"
                onClick={() => {
                  onChange("primary", palette.primary);
                  onChange("secondary", palette.secondary);
                }}
                title={`${palette.primary} + ${palette.secondary}`}
              >
                <i style={{ background: `linear-gradient(135deg, ${palette.primary}, ${palette.secondary})` }} />
                <span>{palette.name}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="control-section">
          <div className="control-label">
            <span>Brilho</span>
            <strong>{lighting.brightness}%</strong>
          </div>
          <RangeControl
            value={lighting.brightness}
            onChange={(value) => onChange("brightness", value)}
            iconStart={<MoonStar size={15} />}
            iconEnd={<SunMedium size={16} />}
          />
          <div className="value-presets">
            {[25, 50, 75, 100].map((value) => (
              <button
                key={value}
                className={lighting.brightness === value ? "active" : ""}
                onClick={() => onChange("brightness", value)}
              >
                {value}%
              </button>
            ))}
          </div>
        </div>

        <div className="control-section">
          <div className="control-label">
            <span>{lighting.effect === "music" ? "Sensibilidade ao som" : "Velocidade do efeito"}</span>
            <strong>{lighting.effect === "music" ? lighting.musicSensitivity : lighting.speed}%</strong>
          </div>
          <RangeControl
            value={lighting.effect === "music" ? lighting.musicSensitivity : lighting.speed}
            onChange={(value) =>
              lighting.effect === "music"
                ? onChange("musicSensitivity", value)
                : onChange("speed", value)
            }
            iconStart={lighting.effect === "music" ? <Volume2 size={15} /> : <Activity size={15} />}
            iconEnd={lighting.effect === "music" ? <Music2 size={16} /> : <Zap size={16} />}
          />
          <div className="value-presets">
            {(lighting.effect === "music"
              ? [
                  { label: "Suave", value: 35 },
                  { label: "Equilibrado", value: 65 },
                  { label: "Agressivo", value: 92 },
                ]
              : [
                  { label: "Lento", value: 25 },
                  { label: "Médio", value: 55 },
                  { label: "Rápido", value: 90 },
                ]
            ).map((preset) => (
              <button
                key={preset.label}
                className={
                  (lighting.effect === "music" ? lighting.musicSensitivity : lighting.speed) === preset.value
                    ? "active"
                    : ""
                }
                onClick={() =>
                  lighting.effect === "music"
                    ? onChange("musicSensitivity", preset.value)
                    : onChange("speed", preset.value)
                }
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        {lighting.effect === "music" && (
          <div className="control-section music-control-card">
            <div className="music-engine-status">
              <span className="music-engine-dot" />
              <div>
                <strong>
                  {scope === "keyboard" ? "MUSIC FOLLOW DO K86" : "ÁUDIO NATIVO DO WINDOWS"}
                </strong>
                <small>Será ativado continuamente ao clicar em Aplicar agora</small>
              </div>
            </div>
            <div className="control-label">
              <span>Resposta musical</span>
              <strong>
                {lighting.musicStyle === "bass"
                  ? "Graves"
                  : lighting.musicStyle === "pulse"
                    ? "Pulso"
                    : "Espectro"}
              </strong>
            </div>
            <div className="music-style-switch">
              <button
                className={lighting.musicStyle === "bass" ? "active" : ""}
                onClick={() => onChange("musicStyle", "bass")}
              >
                <Activity size={15} /> Graves
              </button>
              <button
                className={lighting.musicStyle === "pulse" ? "active" : ""}
                onClick={() => onChange("musicStyle", "pulse")}
              >
                <HeartPulse size={15} /> Pulso
              </button>
              <button
                className={lighting.musicStyle === "spectrum" ? "active" : ""}
                onClick={() => onChange("musicStyle", "spectrum")}
              >
                <Sparkles size={15} /> Espectro
              </button>
            </div>
            <p className="control-hint">
              {scope === "motherboard"
                ? "A SOYO recebe 60 LEDs em tempo real pelo áudio que está tocando no Windows."
                : scope === "keyboard"
                  ? "O teclado usa o Music Follow nativo do firmware (modo 22) e reage pelo próprio controlador."
                  : "A SOYO acompanha o áudio do Windows e o K86 entra em Music Follow ao mesmo tempo."}
            </p>
          </div>
        )}

        {(lighting.effect === "wave" || lighting.effect === "marquee") && (
          <div className="control-section">
            <div className="control-label">
              <span>Direção do movimento</span>
              <strong>{(lighting.direction ?? "left") === "left" ? "Esquerda" : "Direita"}</strong>
            </div>
            <div className="direction-switch">
              <button
                className={(lighting.direction ?? "left") === "left" ? "active" : ""}
                onClick={() => onChange("direction", "left")}
              >
                ← Esquerda
              </button>
              <button
                className={lighting.direction === "right" ? "active" : ""}
                onClick={() => onChange("direction", "right")}
              >
                Direita →
              </button>
            </div>
          </div>
        )}

        {["gradient", "wave", "marquee", "breathing", "heartbeat", "music"].includes(lighting.effect) && (
          <div className="control-section">
            <div className="control-label">
              <span>Segunda cor</span>
              <code>{lighting.secondary.toUpperCase()}</code>
            </div>
            <div className="swatch-row">
              {COLOR_SWATCHES.slice(0, 6).map((color) => (
                <button
                  key={color}
                  className={`swatch ${lighting.secondary === color ? "selected" : ""}`}
                  style={{ background: color }}
                  onClick={() => onChange("secondary", color)}
                />
              ))}
              <label className="custom-color">
                <Plus size={18} />
                <input
                  type="color"
                  value={lighting.secondary}
                  onChange={(event) => onChange("secondary", event.target.value)}
                />
              </label>
            </div>
          </div>
        )}
      </section>

      <section className="effects-panel">
        <div className="panel-heading">
          <div>
            <span className="section-kicker">EFEITOS</span>
            <h2>Escolha uma animação</h2>
          </div>
        </div>
        <div className="effects-grid">
          {visibleEffects.map((effect) => (
            <button
              key={effect.id}
              className={`effect-card ${lighting.effect === effect.id ? "active" : ""}`}
              onClick={() => onChange("effect", effect.id)}
            >
              <span className="effect-icon">
                <effect.icon size={20} />
              </span>
              <span>
                <strong>{effect.name}</strong>
                <small>{effect.description}</small>
              </span>
              {lighting.effect === effect.id && <span className="selected-indicator" />}
            </button>
          ))}
        </div>
      </section>

      <section className="devices-panel">
        <div className="panel-heading">
          <div>
            <span className="section-kicker">DESTINO</span>
            <h2>Dispositivos</h2>
          </div>
          <button className="text-button" onClick={onScan} disabled={scanning}>
            <RefreshCw className={scanning ? "spin" : ""} size={16} />
            Buscar
          </button>
        </div>
        <div className="device-compact-list">
          {devices.map((device) => (
            <CompactDevice
              key={device.id}
              device={device}
              selected={selectedIds.includes(device.id)}
              zoneIndex={zoneSelection[device.id] ?? -1}
              onToggle={() => onToggleDevice(device.id)}
              onZoneChange={(index) => onZoneChange(device.id, index)}
            />
          ))}
          {!devices.length && !scanning && (
            <EmptyState
              icon={ScanLine}
              title={`Nenhum dispositivo em ${scopeLabel}`}
              text="Faça uma nova busca e confirme se o hardware está conectado por USB."
            />
          )}
        </div>
      </section>
    </div>
  );
}

function PcPreview() {
  return (
    <div className="pc-preview" aria-hidden="true">
      <div className="pc-glass">
        <div className="pc-strip" />
        <div className="fan fan-one"><span /></div>
        <div className="fan fan-two"><span /></div>
        <div className="gpu-line" />
        <div className="motherboard-lines"><i /><i /><i /></div>
      </div>
      <div className="pc-feet"><span /><span /></div>
    </div>
  );
}

function KeyboardPreview() {
  return (
    <div className="keyboard-preview" aria-hidden="true">
      {Array.from({ length: 55 }, (_, index) => (
        <i key={index} style={{ "--key-delay": `${(index % 12) * -0.12}s` } as React.CSSProperties} />
      ))}
    </div>
  );
}

function RangeControl({
  value,
  onChange,
  iconStart,
  iconEnd,
}: {
  value: number;
  onChange: (value: number) => void;
  iconStart: React.ReactNode;
  iconEnd: React.ReactNode;
}) {
  return (
    <div className="range-control">
      <span>{iconStart}</span>
      <input
        type="range"
        min="0"
        max="100"
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        style={{ "--range": `${value}%` } as React.CSSProperties}
      />
      <span>{iconEnd}</span>
    </div>
  );
}

function CompactDevice({
  device,
  selected,
  zoneIndex,
  onToggle,
  onZoneChange,
}: {
  device: LumaDevice;
  selected: boolean;
  zoneIndex: number;
  onToggle: () => void;
  onZoneChange: (index: number) => void;
}) {
  const DeviceIcon = iconForDevice(device.type);
  return (
    <div className={`compact-device ${selected ? "selected" : ""}`}>
      <button className="device-main" onClick={onToggle}>
        <span className="device-icon"><DeviceIcon size={20} /></span>
        <span className="device-copy">
          <strong>{device.name}</strong>
          <small>{device.demo ? "Demonstração" : device.type} · {device.leds || "—"} LEDs</small>
        </span>
        <span className={`toggle ${selected ? "on" : ""}`}><i /></span>
      </button>
      {selected && device.zones.length > 0 && (
        <label className="zone-select">
          <Layers3 size={14} />
          <select value={zoneIndex} onChange={(event) => onZoneChange(Number(event.target.value))}>
            <option value={-1}>Todas as zonas</option>
            {device.zones.map((zone, index) => (
              <option value={index} key={`${device.id}-${zone}`}>{zone}</option>
            ))}
          </select>
          <ChevronDown size={14} />
        </label>
      )}
    </div>
  );
}

function DevicesView({
  devices,
  selectedIds,
  zoneSelection,
  scanning,
  onToggle,
  onZoneChange,
  onScan,
}: {
  devices: LumaDevice[];
  selectedIds: string[];
  zoneSelection: Record<string, number>;
  scanning: boolean;
  onToggle: (id: string) => void;
  onZoneChange: (id: string, index: number) => void;
  onScan: () => void;
}) {
  return (
    <div className="page-stack">
      <section className="summary-strip">
        <div>
          <span className="summary-icon"><Layers3 size={20} /></span>
          <div><strong>{devices.length}</strong><span>Encontrados</span></div>
        </div>
        <div>
          <span className="summary-icon"><CirclePower size={20} /></span>
          <div><strong>{selectedIds.length}</strong><span>Selecionados</span></div>
        </div>
        <div>
          <span className="summary-icon"><Lightbulb size={20} /></span>
          <div><strong>{devices.reduce((total, device) => total + device.leds, 0)}</strong><span>LEDs mapeados</span></div>
        </div>
        <button className="primary-button" onClick={onScan} disabled={scanning}>
          <RefreshCw className={scanning ? "spin" : ""} size={17} />
          {scanning ? "Buscando..." : "Buscar novamente"}
        </button>
      </section>

      <section className="full-panel">
        <div className="panel-heading">
          <div>
            <span className="section-kicker">HARDWARE</span>
            <h2>Dispositivos detectados</h2>
          </div>
        </div>
        <div className="device-grid">
          {devices.map((device) => {
            const DeviceIcon = iconForDevice(device.type);
            const selected = selectedIds.includes(device.id);
            return (
              <article className={`device-card ${selected ? "selected" : ""}`} key={device.id}>
                <div className="device-card-top">
                  <span className="large-device-icon"><DeviceIcon size={25} /></span>
                  <div className="status-tag">
                    <span />
                    {device.demo ? "DEMO" : "ONLINE"}
                  </div>
                  <button className="icon-button"><MoreHorizontal size={18} /></button>
                </div>
                <div className="device-card-copy">
                  <span>{device.type}</span>
                  <h3>{device.name}</h3>
                  <p>{device.description || "Dispositivo compatível com OpenRGB"}</p>
                </div>
                <dl className="device-specs">
                  <div><dt>LEDs</dt><dd>{device.leds || "—"}</dd></div>
                  <div><dt>Zonas</dt><dd>{device.zones.length || "—"}</dd></div>
                  <div><dt>Modos</dt><dd>{device.modes.length || "—"}</dd></div>
                </dl>
                {device.zones.length > 0 && (
                  <label className="field compact-field">
                    <span>Zona ativa</span>
                    <select
                      value={zoneSelection[device.id] ?? -1}
                      onChange={(event) => onZoneChange(device.id, Number(event.target.value))}
                    >
                      <option value={-1}>Todas as zonas</option>
                      {device.zones.map((zone, index) => (
                        <option value={index} key={zone}>{zone}</option>
                      ))}
                    </select>
                  </label>
                )}
                <button className={`device-select-button ${selected ? "selected" : ""}`} onClick={() => onToggle(device.id)}>
                  {selected ? "Selecionado para sincronizar" : "Incluir na sincronização"}
                  <span className={`toggle ${selected ? "on" : ""}`}><i /></span>
                </button>
              </article>
            );
          })}
          {!devices.length && !scanning && (
            <EmptyState icon={ScanLine} title="Nada por aqui ainda" text="Conecte o OpenRGB e faça uma nova busca." />
          )}
        </div>
      </section>
    </div>
  );
}

function ProfilesView({
  profiles,
  onApply,
  onCreate,
  onDelete,
}: {
  profiles: SavedProfile[];
  onApply: (profile: SavedProfile) => void;
  onCreate: () => void;
  onDelete: (id: string) => void;
}) {
  return (
    <div className="page-stack">
      <section className="profile-hero">
        <div>
          <span className="section-kicker">CENAS SALVAS</span>
          <h2>Troque o clima do setup em um clique.</h2>
          <p>Perfis guardam efeito, cores, brilho e velocidade juntos.</p>
        </div>
        <button className="primary-button" onClick={onCreate}>
          <Plus size={18} /> Novo perfil
        </button>
      </section>
      <section className="profiles-grid">
        {profiles.map((profile) => {
          const effect = EFFECTS.find((item) => item.id === profile.effect) ?? EFFECTS[0];
          return (
            <article className="profile-card" key={profile.id}>
              <div
                className={`profile-visual effect-${profile.effect}`}
                style={
                  {
                    "--card-primary": profile.primary,
                    "--card-secondary": profile.secondary,
                  } as React.CSSProperties
                }
              >
                <div className="profile-orb" />
                <effect.icon size={24} />
              </div>
              <div className="profile-card-body">
                <div className="profile-title">
                  <div>
                    <span>{effect.name}</span>
                    <h3>{profile.name}</h3>
                  </div>
                  <button className="icon-button danger-hover" onClick={() => onDelete(profile.id)} title="Excluir perfil">
                    <Trash2 size={17} />
                  </button>
                </div>
                <div className="profile-meta">
                  <span><i style={{ background: profile.primary }} />{profile.primary}</span>
                  <span><SunMedium size={14} />{profile.brightness}%</span>
                  <span>
                    {profile.effect === "music" ? <Volume2 size={14} /> : <Gauge size={14} />}
                    {profile.effect === "music" ? profile.musicSensitivity ?? 72 : profile.speed}%
                  </span>
                </div>
                <button className="profile-apply" onClick={() => onApply(profile)}>
                  Aplicar perfil <ChevronRight size={16} />
                </button>
              </div>
            </article>
          );
        })}
        <button className="new-profile-card" onClick={onCreate}>
          <span><Plus size={23} /></span>
          <strong>Criar novo perfil</strong>
          <small>Use a configuração atual</small>
        </button>
      </section>
    </div>
  );
}

function SchedulesView({
  schedules,
  profiles,
  onCreate,
  onToggle,
  onDelete,
}: {
  schedules: Schedule[];
  profiles: SavedProfile[];
  onCreate: () => void;
  onToggle: (id: string) => void;
  onDelete: (id: string) => void;
}) {
  return (
    <div className="page-stack">
      <section className="schedule-overview">
        <div className="schedule-illustration">
          <Clock3 size={34} />
          <span>{timeLabel()}</span>
        </div>
        <div>
          <span className="section-kicker">AUTOMAÇÕES LOCAIS</span>
          <h2>Seu setup muda com a sua rotina.</h2>
          <p>Ative um perfil automaticamente em horários e dias específicos.</p>
        </div>
        <button className="primary-button" onClick={onCreate} disabled={!profiles.length}>
          <Plus size={17} /> Novo agendamento
        </button>
      </section>

      <section className="full-panel">
        <div className="panel-heading">
          <div>
            <span className="section-kicker">ROTINA</span>
            <h2>Agendamentos</h2>
          </div>
          <span className="muted-note">Funcionam enquanto o Luma estiver aberto</span>
        </div>
        <div className="schedule-list">
          {schedules.map((schedule) => {
            const profile = profiles.find((item) => item.id === schedule.profileId);
            return (
              <article className={`schedule-row ${schedule.enabled ? "" : "disabled"}`} key={schedule.id}>
                <div className="schedule-time">{schedule.time}</div>
                <div className="schedule-profile">
                  <span style={{ background: profile?.primary ?? "#64748b" }} />
                  <div>
                    <strong>{profile?.name ?? "Perfil removido"}</strong>
                    <small>{daySummary(schedule.days)}</small>
                  </div>
                </div>
                <button className={`toggle ${schedule.enabled ? "on" : ""}`} onClick={() => onToggle(schedule.id)}><i /></button>
                <button className="icon-button danger-hover" onClick={() => onDelete(schedule.id)}>
                  <Trash2 size={17} />
                </button>
              </article>
            );
          })}
          {!schedules.length && (
            <EmptyState icon={Clock3} title="Nenhuma rotina criada" text="Crie um agendamento para automatizar seus perfis." action="Criar o primeiro" onAction={onCreate} />
          )}
        </div>
      </section>
    </div>
  );
}

function SettingsView({
  system,
  startup,
  scanning,
  testingHardware,
  onChoose,
  onDownload,
  onScan,
  onTest,
  onCloseVendor,
  onStartup,
}: {
  system: LumaSystemStatus;
  startup: boolean;
  scanning: boolean;
  testingHardware: boolean;
  onChoose: () => void;
  onDownload: () => void;
  onScan: () => void;
  onTest: () => void;
  onCloseVendor: () => void;
  onStartup: (enabled: boolean) => void;
}) {
  return (
    <div className="settings-layout">
      <section className="full-panel integration-panel">
        <div className="panel-heading">
          <div>
            <span className="section-kicker">INTEGRAÇÃO</span>
            <h2>{system.provider?.includes("sonix") ? "SOYO / SONIX" : "OpenRGB"}</h2>
          </div>
          <span className={`connection-badge ${system.connected && !system.vendorAppOpen ? "connected" : ""}`}>
            <span />
            {system.vendorAppOpen ? "EM USO PELO SONIX" : system.connected ? "CONECTADO" : "NÃO LOCALIZADO"}
          </span>
        </div>
        <div className="integration-body">
          <div className="integration-logo">
            {system.provider?.includes("sonix") ? <Usb size={31} /> : <AppWindow size={31} />}
            <span>
              {system.provider?.includes("sonix") ? <>SONIX<span>HID</span></> : <>OPEN<span>RGB</span></>}
            </span>
          </div>
          <div className="integration-copy">
            <h3>
              {system.provider?.includes("sonix")
                ? "Driver direto para a SOYO B550M"
                : system.connected
                  ? "Integração pronta para uso"
                  : "Conecte o motor de hardware"}
            </h3>
            <p>
              {system.provider?.includes("sonix")
                ? `Comunicação USB nativa com a SOYO 0C45:7125, incluindo Music Rhythm.${
                    system.attackSharkDetected
                      ? " O Attack Shark K86 3151:4015 também foi identificado pelo protocolo HID."
                      : ""
                  }`
                : system.connected
                  ? "O Luma usará o OpenRGB para conversar com seus controladores e periféricos."
                  : "O OpenRGB é gratuito e permite que o Luma controle dispositivos de fabricantes diferentes."}
            </p>
            {system.executable && <code className="path-code">{system.executable}</code>}
            {system.version && <span className="version-label">{system.version}</span>}
          </div>
          <div className="integration-actions">
            {system.vendorAppOpen && (
              <button className="secondary-button" onClick={onCloseVendor}>
                <Power size={17} /> Fechar SONIX
              </button>
            )}
            {system.provider?.includes("sonix") ? (
              <button className="primary-button" onClick={onTest} disabled={testingHardware || system.vendorAppOpen}>
                {testingHardware ? <LoaderCircle className="spin" size={17} /> : <ShieldCheck size={17} />}
                {testingHardware ? "Testando USB..." : "Executar diagnóstico"}
              </button>
            ) : !system.connected ? (
              <button className="secondary-button" onClick={onDownload}>
                <Download size={17} /> Baixar oficial
              </button>
            ) : null}
            {!system.provider?.includes("sonix") && (
              <button className="primary-button" onClick={onChoose}>
                <Link2 size={17} /> {system.connected ? "Trocar arquivo" : "Localizar OpenRGB.exe"}
              </button>
            )}
            {system.connected && !system.provider?.includes("sonix") && (
              <button className="text-button" onClick={onScan} disabled={scanning}>
                <RefreshCw className={scanning ? "spin" : ""} size={16} /> Testar conexão
              </button>
            )}
            {system.provider?.includes("sonix") && (
              <button className="text-button" onClick={onChoose}>
                <Link2 size={16} /> Adicionar periféricos via OpenRGB
              </button>
            )}
          </div>
        </div>
      </section>

      <section className="full-panel">
        <div className="panel-heading">
          <div>
            <span className="section-kicker">APLICATIVO</span>
            <h2>Preferências</h2>
          </div>
        </div>
        <div className="settings-list">
          {system.provider?.includes("sonix") && (
            <div className="setting-row">
              <span className="setting-icon"><ShieldCheck size={19} /></span>
              <span className="setting-copy">
                <strong>Protocolo da placa validado</strong>
                <small>Pacotes HID de 64 bytes com confirmação de leitura da SOYO.</small>
              </span>
              <span className="setting-value verified-value">USB OK</span>
            </div>
          )}
          {system.attackSharkDetected && (
            <div className="setting-row">
              <span className="setting-icon"><Keyboard size={19} /></span>
              <span className="setting-copy">
                <strong>Attack Shark K86 identificado</strong>
                <small>89 teclas · cores, efeitos, reação por tecla e Music Follow.</small>
              </span>
              <span className={`setting-value ${system.attackSharkAppOpen ? "" : "verified-value"}`}>
                {system.attackSharkAppOpen ? "DRIVER ABERTO" : "HID PRONTO"}
              </span>
            </div>
          )}
          <button className="setting-row" onClick={() => onStartup(!startup)}>
            <span className="setting-icon"><Power size={19} /></span>
            <span className="setting-copy">
              <strong>Iniciar com o Windows</strong>
              <small>Mantenha agendamentos e perfis sempre disponíveis.</small>
            </span>
            <span className={`toggle ${startup ? "on" : ""}`}><i /></span>
          </button>
          <div className="setting-row">
            <span className="setting-icon"><ScanLine size={19} /></span>
            <span className="setting-copy">
              <strong>Busca segura</strong>
              <small>O Luma só envia comandos aos dispositivos selecionados.</small>
            </span>
            <span className="setting-value">Ativa</span>
          </div>
          <div className="setting-row">
            <span className="setting-icon"><MonitorCog size={19} /></span>
            <span className="setting-copy">
              <strong>Modo de compatibilidade</strong>
              <small>Efeitos não suportados são adaptados ao modo disponível mais próximo.</small>
            </span>
            <span className="setting-value">Automático</span>
          </div>
        </div>
      </section>

      <section className="safety-card">
        <span><Zap size={20} /></span>
        <div>
          <strong>{system.provider?.includes("sonix") ? "Controle real habilitado" : "Antes do primeiro controle real"}</strong>
          <p>
            {system.provider?.includes("sonix")
              ? "O Luma usa os protocolos USB da SOYO e do Attack Shark. Feche os aplicativos originais antes de controlar cada dispositivo pelo Luma."
              : "Feche outros programas RGB do fabricante para evitar disputa pelo mesmo controlador. Em algumas placas-mãe, o OpenRGB pode precisar ser aberto como administrador para acessar SMBus."}
          </p>
        </div>
      </section>
    </div>
  );
}

function Modal({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <div className="modal" onMouseDown={(event) => event.stopPropagation()}>
        <div className="modal-header">
          <h3>{title}</h3>
          <button className="icon-button" onClick={onClose}><X size={18} /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

function ScheduleModal({
  draft,
  profiles,
  onChange,
  onClose,
  onSave,
}: {
  draft: { time: string; profileId: string; days: number[] };
  profiles: SavedProfile[];
  onChange: React.Dispatch<React.SetStateAction<{ time: string; profileId: string; days: number[] }>>;
  onClose: () => void;
  onSave: () => void;
}) {
  const dayLabels = ["D", "S", "T", "Q", "Q", "S", "S"];
  return (
    <Modal title="Novo agendamento" onClose={onClose}>
      <div className="form-grid">
        <label className="field">
          <span>Horário</span>
          <input type="time" value={draft.time} onChange={(event) => onChange((current) => ({ ...current, time: event.target.value }))} />
        </label>
        <label className="field">
          <span>Perfil</span>
          <select value={draft.profileId} onChange={(event) => onChange((current) => ({ ...current, profileId: event.target.value }))}>
            {profiles.map((profile) => <option key={profile.id} value={profile.id}>{profile.name}</option>)}
          </select>
        </label>
      </div>
      <div className="field">
        <span>Dias da semana</span>
        <div className="day-picker">
          {dayLabels.map((label, index) => (
            <button
              key={`${label}-${index}`}
              className={draft.days.includes(index) ? "selected" : ""}
              onClick={() =>
                onChange((current) => ({
                  ...current,
                  days: current.days.includes(index)
                    ? current.days.filter((day) => day !== index)
                    : [...current.days, index],
                }))
              }
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <div className="modal-actions">
        <button className="secondary-button" onClick={onClose}>Cancelar</button>
        <button className="primary-button" onClick={onSave} disabled={!draft.time || !draft.profileId || !draft.days.length}>
          <Clock3 size={17} /> Criar agendamento
        </button>
      </div>
    </Modal>
  );
}

function EmptyState({
  icon: Icon,
  title,
  text,
  action,
  onAction,
}: {
  icon: typeof Clock3;
  title: string;
  text: string;
  action?: string;
  onAction?: () => void;
}) {
  return (
    <div className="empty-state">
      <span><Icon size={25} /></span>
      <strong>{title}</strong>
      <p>{text}</p>
      {action && onAction && <button className="text-button" onClick={onAction}>{action} <ChevronRight size={15} /></button>}
    </div>
  );
}

function pageTitle(view: View) {
  const titles: Record<View, string> = {
    studio: "Controle de iluminação",
    devices: "Dispositivos",
    profiles: "Meus perfis",
    schedule: "Agendamentos",
    settings: "Configurações",
  };
  return titles[view];
}

function daySummary(days: number[]) {
  if (days.length === 7) return "Todos os dias";
  if (days.length === 5 && [1, 2, 3, 4, 5].every((day) => days.includes(day))) return "Dias úteis";
  const labels = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
  return days.map((day) => labels[day]).join(", ");
}
