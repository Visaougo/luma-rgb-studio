"""Captura as chamadas da interface de alto nível do writer SONIX."""

from __future__ import annotations

import json
from pathlib import Path
import sys
import time

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / ".runtime" / "pydeps"))

import frida


SCRIPT = r"""
const module = Process.getModuleByName("GamingLightControlWriter.dll");
const factory = new NativeFunction(
  module.findExportByName("GetServiceInstance"),
  "int",
  ["pointer", "pointer"],
  "stdcall"
);
const output = Memory.alloc(Process.pointerSize);
output.writePointer(ptr(0));
factory(Memory.allocUtf16String("I_PiBundle"), output);
const bundle = output.readPointer();
const begin = bundle.add(Process.pointerSize).readPointer();
const plugin = begin.readPointer();
const vtable = plugin.readPointer();

function safePointerBytes(value) {
  try {
    const range = Process.findRangeByAddress(value);
    if (range === null || range.protection.indexOf("r") === -1) return null;
    return Array.from(new Uint8Array(value.readByteArray(32)))
      .map(value => value.toString(16).padStart(2, "0"))
      .join(" ");
  } catch (error) {
    return null;
  }
}

for (let index = 0; index < 30; index++) {
  const target = vtable.add(index * Process.pointerSize).readPointer();
  if (target.compare(module.base) < 0 || target.compare(module.base.add(module.size)) >= 0) continue;
  Interceptor.attach(target, {
    onEnter(args) {
      const values = [];
      for (let argumentIndex = 0; argumentIndex < 12; argumentIndex++) {
        const value = args[argumentIndex];
        values.push({
          value: value.toString(),
          bytes: argumentIndex === 0 ? null : safePointerBytes(value)
        });
      }
      send({
        kind: "writer-call",
        index,
        target: target.toString(),
        timestamp: Date.now(),
        args: values
      });
    }
  });
}

send({kind: "ready", plugin: plugin.toString(), vtable: vtable.toString()});
"""


def main() -> int:
    pid = int(sys.argv[1])
    duration = float(sys.argv[2]) if len(sys.argv) > 2 else 30.0

    def on_message(message: dict, data: bytes | None) -> None:
        payload = message.get("payload") if message.get("type") == "send" else message
        print(json.dumps(payload, ensure_ascii=False), flush=True)

    session = frida.attach(pid)
    script = session.create_script(SCRIPT)
    script.on("message", on_message)
    script.load()
    time.sleep(duration)
    session.detach()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
