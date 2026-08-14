"""Captura temporária e somente-leitura dos pacotes enviados pelo app SONIX."""

from __future__ import annotations

import json
from pathlib import Path
import sys
import time

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / ".runtime" / "pydeps"))

import frida


HOOK = r"""
const module = Process.getModuleByName("SonixHidDll.dll");
const names = [
  "HIDReportOut",
  "HIDReportOut2",
  "HIDReportIn",
  "HIDReportIn2",
  "HIDReportIn3"
];

for (const name of names) {
  const target = module.findExportByName(name);
  if (target === null) continue;

  send({
    kind: "ready",
    name,
    module: module.path,
    address: target.toString()
  });

  Interceptor.attach(target, {
    onEnter(args) {
      this.device = args[0].toInt32();
      this.buffer = args[1];
      this.length = Math.max(0, Math.min(args[2].toInt32(), 256));
      if (name.indexOf("Out") !== -1) {
        const bytes = this.buffer.readByteArray(this.length);
        send({
          kind: "packet-out",
          name,
          device: this.device,
          length: this.length,
          timestamp: Date.now()
        }, bytes);
      }
    },
    onLeave(retval) {
      if (name.indexOf("In") !== -1) {
        const bytes = this.buffer.readByteArray(this.length);
        send({
          kind: "packet-in",
          name,
          device: this.device,
          length: this.length,
          result: retval.toInt32(),
          timestamp: Date.now()
        }, bytes);
      }
    }
  });
}
"""


def main() -> int:
    if len(sys.argv) < 2:
        print(json.dumps({"kind": "error", "message": "PID ausente"}), flush=True)
        return 2

    pid = int(sys.argv[1])
    duration = float(sys.argv[2]) if len(sys.argv) > 2 else 12.0

    def on_message(message: dict, data: bytes | None) -> None:
        if message.get("type") == "send":
            payload = dict(message.get("payload") or {})
            if data:
                payload["hex"] = bytes(data).hex(" ")
            print(json.dumps(payload, ensure_ascii=False), flush=True)
        else:
            print(json.dumps(message, ensure_ascii=False), flush=True)

    session = frida.attach(pid)
    script = session.create_script(HOOK)
    script.on("message", on_message)
    script.load()
    time.sleep(duration)
    session.detach()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
