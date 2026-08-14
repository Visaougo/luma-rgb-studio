const { app, BrowserWindow, dialog, ipcMain, shell } = require("electron");
const fs = require("node:fs");
const path = require("node:path");
const { execFile, spawn } = require("node:child_process");
const { promisify } = require("node:util");

const execFileAsync = promisify(execFile);
const OPENRGB_DOWNLOAD = "https://openrgb.org/releases.html";
const SONIX_VENDOR_APP = "C:\\SONIX\\GamingLightControl\\GamingLightControl.exe";
const SONIX_DLL = "C:\\SONIX\\GamingLightControl\\Bin\\GL\\SonixHidDll.dll";
const ATTACK_SHARK_APP = path.join(
  process.env.LOCALAPPDATA || "",
  "Programs",
  "Attack Shark Driver v4",
  "Attack Shark Driver v4.exe",
);
let mainWindow;
let sonixMusicProcess = null;

function settingsPath() {
  return path.join(app.getPath("userData"), "settings.json");
}

function readSettings() {
  try {
    return JSON.parse(fs.readFileSync(settingsPath(), "utf8"));
  } catch {
    return {};
  }
}

function writeSettings(next) {
  const current = readSettings();
  fs.mkdirSync(path.dirname(settingsPath()), { recursive: true });
  fs.writeFileSync(settingsPath(), JSON.stringify({ ...current, ...next }, null, 2));
}

function candidateOpenRgbPaths() {
  const settings = readSettings();
  return [
    settings.openRgbPath,
    process.env.OPENRGB_PATH,
    "C:\\Program Files\\OpenRGB\\OpenRGB.exe",
    "C:\\Program Files (x86)\\OpenRGB\\OpenRGB.exe",
    path.join(process.env.LOCALAPPDATA || "", "OpenRGB", "OpenRGB.exe"),
    path.join(process.env.USERPROFILE || "", "Downloads", "OpenRGB", "OpenRGB.exe"),
  ].filter(Boolean);
}

function findOpenRgb() {
  const direct = candidateOpenRgbPaths().find((candidate) => {
    try {
      return fs.statSync(candidate).isFile();
    } catch {
      return false;
    }
  });
  return direct || null;
}

function sonixHelperPath() {
  if (app.isPackaged) {
    return path.join(process.resourcesPath, "app.asar.unpacked", "native", "bin", "SonixRgbHelper.exe");
  }
  return path.join(__dirname, "..", "native", "bin", "SonixRgbHelper.exe");
}

function hasSonixSupport() {
  return [sonixHelperPath(), SONIX_VENDOR_APP, SONIX_DLL].every((candidate) => {
    try {
      return fs.statSync(candidate).isFile();
    } catch {
      return false;
    }
  });
}

function hasNativeHelper() {
  try {
    return fs.statSync(sonixHelperPath()).isFile();
  } catch {
    return false;
  }
}

function hasAttackSharkSupport() {
  try {
    return hasNativeHelper() && fs.statSync(ATTACK_SHARK_APP).isFile();
  } catch {
    return false;
  }
}

function parseLastJson(stdout) {
  const lines = String(stdout || "").trim().split(/\r?\n/).filter(Boolean);
  for (let index = lines.length - 1; index >= 0; index -= 1) {
    try {
      return JSON.parse(lines[index]);
    } catch {
      // Continue até encontrar uma linha JSON válida.
    }
  }
  return null;
}

async function runNativeHelper(args) {
  if (!hasNativeHelper()) throw new Error("O componente HID nativo não está disponível.");
  try {
    const result = await execFileAsync(sonixHelperPath(), args, {
      windowsHide: true,
      timeout: 20000,
      maxBuffer: 2 * 1024 * 1024,
    });
    const parsed = parseLastJson(result.stdout);
    if (!parsed) throw new Error("O componente HID não retornou um resultado válido.");
    return parsed;
  } catch (error) {
    const parsed = parseLastJson(error.stdout);
    if (parsed?.message) throw new Error(parsed.message);
    throw new Error(error.message || "O dispositivo HID não respondeu.");
  }
}

async function runSonix(args) {
  if (!hasSonixSupport()) {
    throw new Error("O driver SONIX local não está disponível.");
  }
  return runNativeHelper(args);
}

async function runAttackShark(args) {
  if (!hasAttackSharkSupport()) {
    throw new Error("O Attack Shark Driver v4 não está instalado.");
  }
  return runNativeHelper(args);
}

async function stopSonixMusic() {
  const child = sonixMusicProcess;
  sonixMusicProcess = null;
  if (!child || child.exitCode !== null || child.killed) return;

  await new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      resolve();
    };
    child.once("exit", finish);
    try {
      child.kill();
    } catch {
      finish();
      return;
    }
    setTimeout(finish, 700);
  });
}

async function startSonixMusic(payload) {
  await stopSonixMusic();
  if (!hasSonixSupport()) {
    throw new Error("O driver SONIX local nÃ£o estÃ¡ disponÃ­vel.");
  }

  const args = [
    "music-stream",
    `--color=#${safeColor(payload.color || payload.primary)}`,
    `--color2=#${safeColor(payload.secondary || payload.color)}`,
    `--brightness=${Math.max(0, Math.min(100, Number(payload.brightness) || 0))}`,
    `--sensitivity=${Math.max(0, Math.min(100, Number(payload.musicSensitivity) || 72))}`,
    `--style=${["bass", "pulse", "spectrum"].includes(payload.musicStyle) ? payload.musicStyle : "spectrum"}`,
    `--parent-pid=${process.pid}`,
  ];

  return new Promise((resolve, reject) => {
    const child = spawn(sonixHelperPath(), args, {
      windowsHide: true,
      stdio: ["ignore", "pipe", "pipe"],
    });
    sonixMusicProcess = child;

    let stdout = "";
    let stderr = "";
    let settled = false;
    const timeout = setTimeout(() => {
      if (settled) return;
      settled = true;
      if (sonixMusicProcess === child) sonixMusicProcess = null;
      try { child.kill(); } catch { }
      reject(new Error("O monitor de Ã¡udio demorou para iniciar."));
    }, 8000);

    const settleFromOutput = () => {
      const lines = stdout.split(/\r?\n/).filter(Boolean);
      for (const line of lines) {
        let parsed;
        try {
          parsed = JSON.parse(line);
        } catch {
          continue;
        }
        if (parsed.action !== "music-stream") continue;
        if (settled) return;
        settled = true;
        clearTimeout(timeout);
        if (parsed.ok) {
          resolve({ ...parsed, streaming: true, pid: child.pid });
        } else {
          if (sonixMusicProcess === child) sonixMusicProcess = null;
          try { child.kill(); } catch { }
          reject(new Error(parsed.message || "O monitor de Ã¡udio nÃ£o iniciou."));
        }
        return;
      }
    };

    child.stdout.on("data", (chunk) => {
      stdout += chunk.toString("utf8");
      if (stdout.length > 256 * 1024) stdout = stdout.slice(-128 * 1024);
      settleFromOutput();
    });
    child.stderr.on("data", (chunk) => {
      stderr += chunk.toString("utf8");
      if (stderr.length > 128 * 1024) stderr = stderr.slice(-64 * 1024);
    });
    child.once("error", (error) => {
      if (sonixMusicProcess === child) sonixMusicProcess = null;
      if (!settled) {
        settled = true;
        clearTimeout(timeout);
        reject(error);
      }
    });
    child.once("exit", (code) => {
      if (sonixMusicProcess === child) sonixMusicProcess = null;
      if (!settled) {
        settled = true;
        clearTimeout(timeout);
        const parsed = parseLastJson(stdout);
        reject(new Error(parsed?.message || stderr.trim() || `O monitor de Ã¡udio encerrou (${code ?? "?"}).`));
      }
    });
  });
}

function sonixDevice() {
  return {
    id: "sonix-soyo-b550",
    provider: "sonix",
    openRgbIndex: -1,
    name: "SOYO B550M ARGB V1.0",
    type: "Motherboard",
    description: "Controladora SONIX USB validada por comunicação HID direta",
    location: "USB VID 0C45 · PID 7125",
    serial: "SONIX-0C45-7125",
    modes: ["Static", "Breathing", "Rainbow", "Wave", "Marquee", "Music", "Heartbeat", "Off"],
    zones: ["ARGB1 · ARGB2 · ARGB3 · RGB1 · RGB2 (sincronizadas)"],
    leds: 10,
    online: true,
    demo: false,
    protocol: "SONIX HID 64 bytes",
  };
}

function attackSharkDevice(status = {}) {
  return {
    id: "attackshark-k86",
    provider: "attackshark",
    openRgbIndex: -1,
    name: "Attack Shark K86",
    type: "Keyboard",
    description: "Teclado RGB identificado pelo driver Attack Shark v4",
    location: "USB VID 3151 · PID 4015",
    serial: "ATTACKSHARK-K86-1168",
    modes: [
      "Static",
      "Breathing",
      "Rainbow",
      "Wave",
      "Ripple",
      "Starlight",
      "Sine Wave",
      "Meteor",
      "Reactive",
      "Marquee",
      "Music",
      "Heartbeat",
      "Gradient",
      "Off",
    ],
    zones: ["Teclado completo"],
    leds: 89,
    online: true,
    demo: false,
    protocol: "Attack Shark HID Feature Report · 67 bytes · comando 0x07",
    vendorAppOpen: Boolean(status.driverAppOpen),
  };
}

function splitOpenRgbValues(value) {
  const result = [];
  const regex = /'([^']+)'|\[([^\]]+)\]|(\S+)/g;
  let match;
  while ((match = regex.exec(value)) !== null) {
    result.push((match[1] || match[2] || match[3]).trim());
  }
  return result.filter(Boolean);
}

function parseDevices(output) {
  const lines = output.replace(/\r/g, "").split("\n");
  const devices = [];
  let current = null;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    const header = line.match(/^(\d+):\s+(.+)$/);
    if (header) {
      if (current) devices.push(current);
      current = {
        id: `openrgb-${header[1]}`,
        openRgbIndex: Number(header[1]),
        name: header[2].trim(),
        type: "Dispositivo RGB",
        description: "",
        location: "",
        serial: "",
        modes: [],
        zones: [],
        leds: 0,
        online: true,
        demo: false,
      };
      continue;
    }

    if (!current) continue;
    const property = line.match(/^([A-Za-z]+):\s*(.*)$/);
    if (!property) continue;
    const [, key, value] = property;

    if (key === "Type") current.type = value || current.type;
    if (key === "Description") current.description = value;
    if (key === "Location") current.location = value;
    if (key === "Serial") current.serial = value;
    if (key === "Modes") current.modes = splitOpenRgbValues(value);
    if (key === "Zones") current.zones = splitOpenRgbValues(value);
    if (key === "LEDs") current.leds = splitOpenRgbValues(value).length;
  }

  if (current) devices.push(current);
  return devices;
}

function demoDevices() {
  return [
    {
      id: "demo-mainboard",
      openRgbIndex: 0,
      name: "Controlador ARGB da placa-mãe",
      type: "Motherboard",
      description: "Headers ARGB 5V — demonstração",
      location: "JARGB / ADD_GEN2",
      serial: "MODO-DEMO",
      modes: ["Static", "Breathing", "Rainbow", "Color Cycle", "Wave"],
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
      modes: ["Static", "Breathing", "Rainbow", "Wave", "Reactive"],
      zones: ["Todas as teclas", "WASD", "Numpad"],
      leds: 104,
      online: true,
      demo: true,
    },
  ];
}

async function runOpenRgb(args) {
  const executable = findOpenRgb();
  if (!executable) {
    return { demo: true, stdout: "", stderr: "" };
  }

  try {
    const result = await execFileAsync(executable, args, {
      windowsHide: true,
      timeout: 20000,
      maxBuffer: 4 * 1024 * 1024,
    });
    return { demo: false, stdout: result.stdout || "", stderr: result.stderr || "" };
  } catch (error) {
    const detail = [error.stdout, error.stderr, error.message].filter(Boolean).join("\n");
    throw new Error(detail || "O OpenRGB não respondeu.");
  }
}

function safeMode(mode) {
  return String(mode || "static").replace(/[^\w\s-]/g, "").slice(0, 64);
}

function safeColor(color) {
  const normalized = String(color || "#ffffff").replace("#", "").toUpperCase();
  return /^[0-9A-F]{6}$/.test(normalized) ? normalized : "FFFFFF";
}

async function applyLighting(payload) {
  const devices = Array.isArray(payload.devices) ? payload.devices.slice(0, 20) : [];
  const sonixDevices = devices.filter(
    (device) => device.provider === "sonix" || device.id === "sonix-soyo-b550",
  );
  const attackSharkDevices = devices.filter(
    (device) => device.provider === "attackshark" || device.id === "attackshark-k86",
  );
  const openRgbDevices = devices.filter(
    (device) =>
      !sonixDevices.includes(device) &&
      !attackSharkDevices.includes(device) &&
      !device.demo,
  );
  const realDeviceCount = sonixDevices.length + attackSharkDevices.length + openRgbDevices.length;

  if (!realDeviceCount) {
    await new Promise((resolve) => setTimeout(resolve, 340));
    return { ok: true, demo: true, applied: devices.length };
  }

  const results = [];
  if (sonixDevices.length) {
    const device = sonixDevices[0];
    const mode = payload.power === false
      ? "off"
      : safeMode(device.mode || payload.mode || payload.effect).toLowerCase();
    let sonixResult;
    if (payload.power !== false && (mode === "music" || payload.effect === "music")) {
      sonixResult = await startSonixMusic(payload);
    } else {
      await stopSonixMusic();
      sonixResult = await runSonix([
        "apply",
        `--mode=${mode}`,
        `--color=#${safeColor(payload.power === false ? "#000000" : payload.color || payload.primary)}`,
        `--color2=#${safeColor(payload.power === false ? "#000000" : payload.secondary || payload.color)}`,
        `--brightness=${payload.power === false ? 0 : Math.max(0, Math.min(100, Number(payload.brightness) || 0))}`,
        `--speed=${Math.max(0, Math.min(100, Number(payload.speed) || 0))}`,
        `--direction=${payload.direction === "right" ? "right" : "left"}`,
      ]);
    }
    results.push({ provider: "sonix", ...sonixResult });
  }

  if (attackSharkDevices.length) {
    const device = attackSharkDevices[0];
    const mode = payload.power === false
      ? "off"
      : safeMode(device.mode || payload.mode || payload.effect).toLowerCase();
    const responseSpeed = payload.effect === "music"
      ? payload.musicSensitivity
      : payload.speed;
    const attackResult = await runAttackShark([
      "attack-apply",
      `--mode=${mode}`,
      `--color=#${safeColor(payload.power === false ? "#000000" : payload.color || payload.primary)}`,
      `--brightness=${payload.power === false ? 0 : Math.max(0, Math.min(100, Number(payload.brightness) || 0))}`,
      `--speed=${Math.max(0, Math.min(100, Number(responseSpeed) || 0))}`,
      `--music-style=${["bass", "pulse", "spectrum"].includes(payload.musicStyle) ? payload.musicStyle : "spectrum"}`,
    ]);
    results.push({ provider: "attackshark", ...attackResult });
  }

  for (const device of openRgbDevices) {
    const args = ["--device", String(Number(device.openRgbIndex) || 0)];
    if (Number.isInteger(device.zoneIndex) && device.zoneIndex >= 0) {
      args.push("--zone", String(device.zoneIndex));
    }
    if (payload.power === false) {
      args.push("--mode", "static", "--color", "000000");
    } else {
      args.push("--mode", safeMode(device.mode || payload.mode));
      const colors = Array.isArray(payload.colors) ? payload.colors.slice(0, 16) : [payload.color];
      args.push("--color", colors.map(safeColor).join(","));
      args.push("--brightness", String(Math.max(0, Math.min(100, Number(payload.brightness) || 0))));
      if (payload.speed !== undefined) {
        args.push("--speed", String(Math.max(0, Math.min(100, Number(payload.speed) || 0))));
      }
    }
    results.push({ provider: "openrgb", ...(await runOpenRgb(args)) });
  }
  return {
    ok: true,
    demo: false,
    provider: sonixDevices.length && attackSharkDevices.length
      ? "sonix+attackshark"
      : sonixDevices.length
        ? "sonix"
        : attackSharkDevices.length
          ? "attackshark"
          : "openrgb",
    applied: results.length,
    results,
  };
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 1080,
    minHeight: 700,
    backgroundColor: "#080b12",
    titleBarStyle: "hidden",
    titleBarOverlay: false,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  const devUrl = process.env.VITE_DEV_SERVER_URL;
  if (devUrl) {
    mainWindow.loadURL(devUrl);
  } else {
    mainWindow.loadFile(path.join(__dirname, "..", "dist", "index.html"));
  }

  mainWindow.once("ready-to-show", () => mainWindow.show());
}

app.whenReady().then(() => {
  createWindow();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});

app.on("before-quit", () => {
  void stopSonixMusic();
});

ipcMain.handle("system:get-status", async () => {
  let sonix = null;
  if (hasSonixSupport()) {
    try {
      sonix = await runSonix(["status"]);
    } catch {
      sonix = null;
    }
  }
  let attackShark = null;
  if (hasAttackSharkSupport()) {
    try {
      attackShark = await runAttackShark(["attack-status"]);
    } catch {
      attackShark = null;
    }
  }
  const executable = findOpenRgb();
  let version = null;
  if (executable) {
    try {
      const result = await runOpenRgb(["--version"]);
      version = (result.stdout || result.stderr).split(/\r?\n/).find(Boolean) || "OpenRGB";
    } catch {
      version = "OpenRGB encontrado";
    }
  }
  const connected = Boolean(sonix?.ok || attackShark?.ok || executable);
  const providers = [
    sonix?.ok ? "sonix" : null,
    attackShark?.ok ? "attackshark" : null,
    executable ? "openrgb" : null,
  ].filter(Boolean);
  return {
    connected,
    executable: sonix?.ok ? SONIX_DLL : attackShark?.ok ? ATTACK_SHARK_APP : executable,
    version: sonix?.ok
      ? `SONIX V1.00.019 · USB 0C45:7125${attackShark?.ok ? " · Attack Shark K86 3151:4015" : ""}`
      : attackShark?.ok
        ? "Attack Shark Driver v4 · K86 USB 3151:4015"
        : version,
    provider: providers.length ? providers.join("+") : "demo",
    providerLabel: sonix?.ok && attackShark?.ok
      ? "SONIX + Attack Shark direto"
      : sonix?.ok
        ? "Driver SONIX direto"
        : attackShark?.ok
          ? "Attack Shark HID direto"
          : executable
            ? "OpenRGB"
            : "Demonstração",
    controller: [
      sonix?.ok ? "SOYO B550M ARGB V1.0" : null,
      attackShark?.ok ? "Attack Shark K86" : null,
    ].filter(Boolean).join(" + ") || null,
    vendorAppOpen: Boolean(sonix?.vendorAppOpen),
    attackSharkAppOpen: Boolean(attackShark?.driverAppOpen),
    attackSharkDetected: Boolean(attackShark?.ok),
    protocolTested: Boolean(sonix?.ok),
    demo: !connected,
  };
});

ipcMain.handle("system:scan", async () => {
  const detectedDevices = [];
  let sonixError = null;
  if (hasSonixSupport()) {
    try {
      const status = await runSonix(["status"]);
      if (status.ok) detectedDevices.push(sonixDevice());
    } catch (error) {
      sonixError = error.message;
    }
  }
  if (hasAttackSharkSupport()) {
    try {
      const status = await runAttackShark(["attack-status"]);
      if (status.ok) detectedDevices.push(attackSharkDevice(status));
    } catch {
      // O teclado continua opcional; outros provedores ainda podem ser usados.
    }
  }

  if (!findOpenRgb() && !detectedDevices.length) {
    return { connected: false, demo: true, devices: demoDevices(), error: null };
  }
  if (!findOpenRgb()) {
    return { connected: true, demo: false, devices: detectedDevices, error: sonixError };
  }
  try {
    const result = await runOpenRgb(["--list-devices"]);
    const devices = [
      ...detectedDevices,
      ...parseDevices(`${result.stdout}\n${result.stderr}`).map((device) => ({
        ...device,
        provider: "openrgb",
      })),
    ];
    return {
      connected: true,
      demo: false,
      devices,
      error: devices.length ? null : "O OpenRGB abriu, mas não encontrou dispositivos compatíveis.",
    };
  } catch (error) {
    return {
      connected: detectedDevices.length > 0,
      demo: false,
      devices: detectedDevices,
      error: error.message,
    };
  }
});

ipcMain.handle("system:test-sonix", async () => runSonix(["self-test"]));
ipcMain.handle("system:close-sonix", async () => {
  try {
    await execFileAsync("taskkill.exe", ["/F", "/IM", "GamingLightControl.exe"], {
      windowsHide: true,
      timeout: 10000,
    });
  } catch (error) {
    const detail = String(error.stderr || error.message || "").toLowerCase();
    if (!detail.includes("não foi encontrado") && !detail.includes("not found")) throw error;
  }
  return { ok: true };
});

ipcMain.handle("system:choose-openrgb", async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    title: "Selecione o OpenRGB.exe",
    properties: ["openFile"],
    filters: [{ name: "OpenRGB", extensions: ["exe"] }],
  });
  if (result.canceled || !result.filePaths[0]) return { canceled: true };
  const selected = result.filePaths[0];
  if (path.basename(selected).toLowerCase() !== "openrgb.exe") {
    return { canceled: false, ok: false, error: "Selecione o arquivo OpenRGB.exe." };
  }
  writeSettings({ openRgbPath: selected });
  return { canceled: false, ok: true, executable: selected };
});

ipcMain.handle("system:clear-openrgb", () => {
  writeSettings({ openRgbPath: null });
  return { ok: true };
});

ipcMain.handle("system:open-download", async () => {
  await shell.openExternal(OPENRGB_DOWNLOAD);
  return { ok: true };
});

ipcMain.handle("rgb:apply", (_event, payload) => applyLighting(payload || {}));
ipcMain.handle("app:get-startup", () => app.getLoginItemSettings().openAtLogin);
ipcMain.handle("app:set-startup", (_event, enabled) => {
  app.setLoginItemSettings({ openAtLogin: Boolean(enabled), openAsHidden: false });
  return app.getLoginItemSettings().openAtLogin;
});

ipcMain.on("window:minimize", () => mainWindow?.minimize());
ipcMain.on("window:maximize", () => {
  if (!mainWindow) return;
  mainWindow.isMaximized() ? mainWindow.unmaximize() : mainWindow.maximize();
});
ipcMain.on("window:close", () => mainWindow?.close());
