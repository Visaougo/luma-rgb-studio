"""Inspeciona, sem alterar LEDs, a interface de serviço exposta pela DLL SONIX."""

from __future__ import annotations

import json
from pathlib import Path
import sys
import time

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / ".runtime" / "pydeps"))

import frida


SCRIPT = r"""
const module = Process.getModuleByName("GamingLightControlWriter.dll");
const factoryAddress = module.findExportByName("GetServiceInstance");
const factory = new NativeFunction(factoryAddress, "int", ["pointer", "pointer"], "stdcall");
const serviceName = Memory.allocUtf16String("I_PiBundle");
const output = Memory.alloc(Process.pointerSize);
output.writePointer(ptr(0));
const result = factory(serviceName, output);
const service = output.readPointer();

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

let first = ptr(0);
try {
  first = service.readPointer();
} catch (error) {}

const plugins = [];
try {
  const begin = service.add(Process.pointerSize).readPointer();
  const end = service.add(Process.pointerSize * 2).readPointer();
  for (let cursor = begin; cursor.compare(end) < 0; cursor = cursor.add(Process.pointerSize)) {
    const plugin = cursor.readPointer();
    const vtable = plugin.readPointer();
    const getBundleName = new NativeFunction(vtable.readPointer(), "pointer", ["pointer"], "stdcall");
    const getInterfaceName = new NativeFunction(
      vtable.add(Process.pointerSize).readPointer(),
      "pointer",
      ["pointer"],
      "stdcall"
    );
    plugins.push({
      plugin: plugin.toString(),
      bundleName: getBundleName(plugin).readUtf16String(),
      interfaceName: getInterfaceName(plugin).readUtf16String(),
      vtable: vtable.toString(),
      vtablePointers: readPointers(vtable, 32)
    });
  }
} catch (error) {
  plugins.push({error: error.message});
}

send({
  kind: "writer-service",
  result,
  service: service.toString(),
  servicePointers: readPointers(service, 24),
  first: first.toString(),
  firstPointers: first.isNull() ? [] : readPointers(first, 24),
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
