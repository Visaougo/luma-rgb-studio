"""Inspeciona a interface de armazenamento de configurações SONIX."""

from __future__ import annotations

import json
from pathlib import Path
import sys
import time

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / ".runtime" / "pydeps"))

import frida


SCRIPT = r"""
const module = Process.getModuleByName("GamingLightControlStorage.dll");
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
const end = bundle.add(Process.pointerSize * 2).readPointer();

function readPointers(address, count) {
  const values = [];
  for (let index = 0; index < count; index++) {
    try {
      values.push(address.add(index * Process.pointerSize).readPointer().toString());
    } catch (error) {
      values.push("unreadable");
    }
  }
  return values;
}

const plugins = [];
for (let cursor = begin; cursor.compare(end) < 0; cursor = cursor.add(Process.pointerSize)) {
  const plugin = cursor.readPointer();
  const vtable = plugin.readPointer();
  const getName = offset => new NativeFunction(
    vtable.add(offset * Process.pointerSize).readPointer(),
    "pointer",
    ["pointer"],
    "stdcall"
  )(plugin).readUtf16String();
  plugins.push({
    plugin: plugin.toString(),
    bundleName: getName(0),
    interfaceName: getName(1),
    vtable: vtable.toString(),
    vtablePointers: readPointers(vtable, 64)
  });
}

send({
  kind: "storage-service",
  bundle: bundle.toString(),
  plugins,
  moduleBase: module.base.toString(),
  moduleSize: module.size
});
"""


def main() -> int:
    pid = int(sys.argv[1])

    def on_message(message: dict, data: bytes | None) -> None:
        print(json.dumps(message, ensure_ascii=False), flush=True)

    session = frida.attach(pid)
    script = session.create_script(SCRIPT)
    script.on("message", on_message)
    script.load()
    time.sleep(0.5)
    session.detach()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
