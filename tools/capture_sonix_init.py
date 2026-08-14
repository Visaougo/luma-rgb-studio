"""Launch the official SONIX app suspended and capture its HID initializer."""

from __future__ import annotations

import json
from pathlib import Path
import sys
import time

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / ".runtime" / "pydeps"))

import frida


HOOK = r"""
let installed = false;

function install(module) {
  if (installed || module.name.toLowerCase() !== "sonixhiddll.dll") return;
  const target = module.findExportByName("FindDeviceWithID");
  if (target === null) return;
  installed = true;
  send({kind: "ready", module: module.path, address: target.toString()});
  Interceptor.attach(target, {
    onEnter(args) {
      this.values = [];
      for (let index = 0; index < 6; index++) {
        this.values.push(args[index].toUInt32());
      }
      send({kind: "find-enter", timestamp: Date.now(), args: this.values});
    },
    onLeave(retval) {
      send({
        kind: "find-leave",
        timestamp: Date.now(),
        result: retval.toInt32(),
        args: this.values
      });
    }
  });
}

Process.attachModuleObserver({
  onAdded(module) {
    install(module);
  }
});
"""


def main() -> int:
    executable = r"C:\SONIX\GamingLightControl\GamingLightControl.exe"
    log_path = Path(__file__).resolve().parents[1] / ".runtime" / "sonix.init.log"
    log_path.write_text("", encoding="utf-8")

    def emit(payload: dict) -> None:
        line = json.dumps(payload, ensure_ascii=False)
        with log_path.open("a", encoding="utf-8") as log:
            log.write(line + "\n")
        print(line, flush=True)

    device = frida.get_local_device()
    pid = device.spawn([executable])
    session = device.attach(pid)

    def on_message(message: dict, data: bytes | None) -> None:
        payload = message.get("payload") if message.get("type") == "send" else message
        emit(payload)

    script = session.create_script(HOOK)
    script.on("message", on_message)
    script.load()
    device.resume(pid)
    time.sleep(6)
    session.detach()
    emit({"kind": "done", "pid": pid})
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
