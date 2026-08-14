"""Capture local HID writes made by the installed Attack Shark helper.

This is a diagnostic-only Frida hook. It does not inject commands into the
keyboard; it records the buffers that the official driver sends while the UI
is being operated.
"""

from __future__ import annotations

import json
from pathlib import Path
import sys
import time

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / ".runtime" / "pydeps"))

import frida


HOOK = r"""
const maxCapture = 512;
const getFinalPathAddress = Module.findGlobalExportByName("GetFinalPathNameByHandleW");
const getFinalPath = getFinalPathAddress === null
  ? null
  : new NativeFunction(getFinalPathAddress, "uint", ["pointer", "pointer", "uint", "uint"]);
const ntQueryObjectAddress = Module.findGlobalExportByName("NtQueryObject");
const ntQueryObject = ntQueryObjectAddress === null
  ? null
  : new NativeFunction(
      ntQueryObjectAddress,
      "int",
      ["pointer", "uint", "pointer", "uint", "pointer"]
    );

function pathForHandle(handle) {
  if (getFinalPath === null) return "";
  try {
    const buffer = Memory.alloc(4096);
    const length = getFinalPath(handle, buffer, 2048, 0);
    if (length > 0 && length < 2048) return buffer.readUtf16String(length);
  } catch (_) {
    // Fall through to the native object-manager name below.
  }
  if (ntQueryObject === null) return "";
  try {
    const buffer = Memory.alloc(8192);
    const returnedLength = Memory.alloc(4);
    const status = ntQueryObject(handle, 1, buffer, 8192, returnedLength);
    if (status !== 0) return "";
    const stringLength = buffer.readU16();
    const pointerOffset = Process.pointerSize === 8 ? 8 : 4;
    const stringPointer = buffer.add(pointerOffset).readPointer();
    if (stringLength <= 0 || stringPointer.isNull()) return "";
    return stringPointer.readUtf16String(Math.floor(stringLength / 2));
  } catch (_) {
    return "";
  }
}

function safeLength(value) {
  try {
    return Math.max(0, Math.min(value.toInt32(), maxCapture));
  } catch (_) {
    return 0;
  }
}

function dump(kind, details, pointer, length) {
  const size = Math.max(0, Math.min(length, maxCapture));
  let bytes = null;
  if (pointer && !pointer.isNull() && size > 0) {
    try {
      bytes = pointer.readByteArray(size);
    } catch (error) {
      details.readError = String(error);
    }
  }
  details.kind = kind;
  details.timestamp = Date.now();
  details.length = size;
  send(details, bytes);
}

function hookExport(moduleName, exportName, callbacks) {
  const address = Module.findGlobalExportByName(exportName);
  if (address === null) return;
  send({
    kind: "ready",
    module: moduleName,
    name: exportName,
    address: address.toString()
  });
  Interceptor.attach(address, callbacks);
}

hookExport("hid.dll", "HidD_SetFeature", {
  onEnter(args) {
    this.handle = args[0];
    this.buffer = args[1];
    this.size = safeLength(args[2]);
    dump("HidD_SetFeature-enter", {
      handle: this.handle.toString(),
      path: pathForHandle(this.handle)
    }, this.buffer, this.size);
  },
  onLeave(retval) {
    send({
      kind: "HidD_SetFeature-leave",
      timestamp: Date.now(),
      handle: this.handle.toString(),
      result: retval.toInt32()
    });
  }
});

hookExport("hid.dll", "HidD_SetOutputReport", {
  onEnter(args) {
    this.handle = args[0];
    this.buffer = args[1];
    this.size = safeLength(args[2]);
    dump("HidD_SetOutputReport-enter", {
      handle: this.handle.toString(),
      path: pathForHandle(this.handle)
    }, this.buffer, this.size);
  },
  onLeave(retval) {
    send({
      kind: "HidD_SetOutputReport-leave",
      timestamp: Date.now(),
      handle: this.handle.toString(),
      result: retval.toInt32()
    });
  }
});

hookExport("kernel32.dll", "WriteFile", {
  onEnter(args) {
    this.handle = args[0];
    this.buffer = args[1];
    this.size = safeLength(args[2]);
    this.capture = this.size > 0 && this.size <= 128;
    if (!this.capture) return;
    dump("WriteFile-enter", {
      handle: this.handle.toString(),
      path: pathForHandle(this.handle)
    }, this.buffer, this.size);
  },
  onLeave(retval) {
    if (!this.capture) return;
    send({
      kind: "WriteFile-leave",
      timestamp: Date.now(),
      handle: this.handle.toString(),
      result: retval.toInt32()
    });
  }
});

hookExport("kernel32.dll", "DeviceIoControl", {
  onEnter(args) {
    this.handle = args[0];
    this.controlCode = args[1].toUInt32();
    this.capture = [
      0x000b0191, // IOCTL_HID_SET_FEATURE
      0x000b0195, // IOCTL_HID_SET_OUTPUT_REPORT
      0x000b000f, // IOCTL_HID_WRITE_REPORT
      0x000b01a1
    ].indexOf(this.controlCode) !== -1;
    if (!this.capture) return;
    this.input = args[2];
    this.inputSize = safeLength(args[3]);
    this.output = args[4];
    this.outputSize = safeLength(args[5]);
    dump("DeviceIoControl-in", {
      handle: this.handle.toString(),
      controlCode: "0x" + this.controlCode.toString(16),
      outputLength: this.outputSize
    }, this.input, this.inputSize);
  },
  onLeave(retval) {
    if (!this.capture) return;
    dump("DeviceIoControl-out", {
      handle: this.handle.toString(),
      controlCode: "0x" + this.controlCode.toString(16),
      result: retval.toInt32()
    }, this.output, this.outputSize);
  }
});
"""


def main() -> int:
    if len(sys.argv) < 2:
        print(json.dumps({"kind": "error", "message": "PID ausente"}), flush=True)
        return 2

    pid = int(sys.argv[1])
    duration = float(sys.argv[2]) if len(sys.argv) > 2 else 30.0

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
