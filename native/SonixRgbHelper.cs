using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Globalization;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Threading;
using Microsoft.Win32.SafeHandles;

internal static class SonixRgbHelper
{
    private const int VendorId = 0x0C45;
    private const int ProductId = 0x7125;
    private const int AttackSharkVendorId = 0x3151;
    private const int AttackSharkProductId = 0x4015;
    private const int AttackSharkFeatureReportLength = 67;
    private const int PacketSize = 64;
    private const uint DigcfPresent = 0x00000002;
    private const uint DigcfDeviceInterface = 0x00000010;
    private const uint GenericRead = 0x80000000;
    private const uint GenericWrite = 0x40000000;
    private const uint FileShareRead = 0x00000001;
    private const uint FileShareWrite = 0x00000002;
    private const uint OpenExisting = 3;

    [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    private static extern bool SetDllDirectory(string path);

    [DllImport("SonixHidDll.dll", CallingConvention = CallingConvention.StdCall)]
    private static extern int FindDeviceWithID(int vendorId, int productId, int deviceType);

    [DllImport("SonixHidDll.dll", CallingConvention = CallingConvention.StdCall)]
    private static extern int HIDReportOut(int deviceIndex, [In] byte[] buffer, int length);

    [DllImport("SonixHidDll.dll", CallingConvention = CallingConvention.StdCall)]
    private static extern int HIDReportOut2(int deviceIndex, [In] byte[] buffer, int length);

    [DllImport("SonixHidDll.dll", CallingConvention = CallingConvention.StdCall)]
    private static extern int HIDReportIn(int deviceIndex, [Out] byte[] buffer, int length);

    [DllImport("hid.dll")]
    private static extern void HidD_GetHidGuid(out Guid hidGuid);

    [DllImport("hid.dll", SetLastError = true)]
    private static extern bool HidD_SetFeature(SafeFileHandle device, [In] byte[] reportBuffer, int reportBufferLength);

    [DllImport("hid.dll", SetLastError = true)]
    private static extern bool HidD_GetPreparsedData(SafeFileHandle device, out IntPtr preparsedData);

    [DllImport("hid.dll", SetLastError = true)]
    private static extern bool HidD_FreePreparsedData(IntPtr preparsedData);

    [DllImport("hid.dll")]
    private static extern int HidP_GetCaps(IntPtr preparsedData, out HidpCaps capabilities);

    [DllImport("ntdll.dll")]
    private static extern int NtQueryObject(
        SafeFileHandle handle,
        int objectInformationClass,
        IntPtr objectInformation,
        int objectInformationLength,
        out int returnLength
    );

    [DllImport("setupapi.dll", CharSet = CharSet.Auto, SetLastError = true)]
    private static extern IntPtr SetupDiGetClassDevs(
        ref Guid classGuid,
        string enumerator,
        IntPtr parentWindow,
        uint flags
    );

    [DllImport("setupapi.dll", SetLastError = true)]
    private static extern bool SetupDiEnumDeviceInterfaces(
        IntPtr deviceInfoSet,
        IntPtr deviceInfoData,
        ref Guid interfaceClassGuid,
        uint memberIndex,
        ref SpDeviceInterfaceData deviceInterfaceData
    );

    [DllImport("setupapi.dll", CharSet = CharSet.Auto, SetLastError = true)]
    private static extern bool SetupDiGetDeviceInterfaceDetail(
        IntPtr deviceInfoSet,
        ref SpDeviceInterfaceData deviceInterfaceData,
        IntPtr deviceInterfaceDetailData,
        int deviceInterfaceDetailDataSize,
        out int requiredSize,
        IntPtr deviceInfoData
    );

    [DllImport("setupapi.dll", SetLastError = true)]
    private static extern bool SetupDiDestroyDeviceInfoList(IntPtr deviceInfoSet);

    [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    private static extern SafeFileHandle CreateFile(
        string fileName,
        uint desiredAccess,
        uint shareMode,
        IntPtr securityAttributes,
        uint creationDisposition,
        uint flagsAndAttributes,
        IntPtr templateFile
    );

    [StructLayout(LayoutKind.Sequential)]
    private struct SpDeviceInterfaceData
    {
        public int Size;
        public Guid InterfaceClassGuid;
        public int Flags;
        public IntPtr Reserved;
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct HidpCaps
    {
        public ushort Usage;
        public ushort UsagePage;
        public ushort InputReportByteLength;
        public ushort OutputReportByteLength;
        public ushort FeatureReportByteLength;

        [MarshalAs(UnmanagedType.ByValArray, SizeConst = 17)]
        public ushort[] Reserved;

        public ushort NumberLinkCollectionNodes;
        public ushort NumberInputButtonCaps;
        public ushort NumberInputValueCaps;
        public ushort NumberInputDataIndices;
        public ushort NumberOutputButtonCaps;
        public ushort NumberOutputValueCaps;
        public ushort NumberOutputDataIndices;
        public ushort NumberFeatureButtonCaps;
        public ushort NumberFeatureValueCaps;
        public ushort NumberFeatureDataIndices;
    }

    private enum EDataFlow
    {
        Render = 0,
        Capture = 1,
        All = 2
    }

    private enum ERole
    {
        Console = 0,
        Multimedia = 1,
        Communications = 2
    }

    private enum AudioClientShareMode
    {
        Shared = 0,
        Exclusive = 1
    }

    [Flags]
    private enum AudioClientStreamFlags
    {
        None = 0,
        Loopback = 0x00020000
    }

    [Flags]
    private enum AudioClientBufferFlags
    {
        None = 0,
        DataDiscontinuity = 0x1,
        Silent = 0x2,
        TimestampError = 0x4
    }

    [StructLayout(LayoutKind.Sequential, Pack = 2)]
    private struct WaveFormatEx
    {
        public ushort FormatTag;
        public ushort Channels;
        public uint SamplesPerSecond;
        public uint AverageBytesPerSecond;
        public ushort BlockAlign;
        public ushort BitsPerSample;
        public ushort ExtraSize;
    }

    [ComImport]
    [Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")]
    private class MMDeviceEnumeratorComObject
    {
    }

    [ComImport]
    [Guid("A95664D2-9614-4F35-A746-DE8DB63617E6")]
    [InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    private interface IMMDeviceEnumerator
    {
        [PreserveSig]
        int EnumAudioEndpoints(EDataFlow dataFlow, int stateMask, out IntPtr devices);

        [PreserveSig]
        int GetDefaultAudioEndpoint(EDataFlow dataFlow, ERole role, out IMMDevice endpoint);

        [PreserveSig]
        int GetDevice([MarshalAs(UnmanagedType.LPWStr)] string id, out IMMDevice device);

        [PreserveSig]
        int RegisterEndpointNotificationCallback(IntPtr client);

        [PreserveSig]
        int UnregisterEndpointNotificationCallback(IntPtr client);
    }

    [ComImport]
    [Guid("D666063F-1587-4E43-81F1-B948E807363F")]
    [InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    private interface IMMDevice
    {
        [PreserveSig]
        int Activate(
            ref Guid interfaceId,
            int classContext,
            IntPtr activationParameters,
            [MarshalAs(UnmanagedType.IUnknown)] out object instance
        );

        [PreserveSig]
        int OpenPropertyStore(int access, out IntPtr properties);

        [PreserveSig]
        int GetId([MarshalAs(UnmanagedType.LPWStr)] out string id);

        [PreserveSig]
        int GetState(out int state);
    }

    [ComImport]
    [Guid("1CB9AD4C-DBFA-4c32-B178-C2F568A703B2")]
    [InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    private interface IAudioClient
    {
        [PreserveSig]
        int Initialize(
            AudioClientShareMode shareMode,
            AudioClientStreamFlags streamFlags,
            long bufferDuration,
            long periodicity,
            IntPtr format,
            IntPtr audioSessionGuid
        );

        [PreserveSig]
        int GetBufferSize(out uint bufferFrames);

        [PreserveSig]
        int GetStreamLatency(out long latency);

        [PreserveSig]
        int GetCurrentPadding(out uint paddingFrames);

        [PreserveSig]
        int IsFormatSupported(
            AudioClientShareMode shareMode,
            IntPtr format,
            out IntPtr closestMatch
        );

        [PreserveSig]
        int GetMixFormat(out IntPtr format);

        [PreserveSig]
        int GetDevicePeriod(out long defaultPeriod, out long minimumPeriod);

        [PreserveSig]
        int Start();

        [PreserveSig]
        int Stop();

        [PreserveSig]
        int Reset();

        [PreserveSig]
        int SetEventHandle(IntPtr eventHandle);

        [PreserveSig]
        int GetService(ref Guid interfaceId, [MarshalAs(UnmanagedType.IUnknown)] out object service);
    }

    [ComImport]
    [Guid("C8ADBD64-E71E-48A0-A4DE-185C395CD317")]
    [InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    private interface IAudioCaptureClient
    {
        [PreserveSig]
        int GetBuffer(
            out IntPtr data,
            out uint frames,
            out AudioClientBufferFlags flags,
            out ulong devicePosition,
            out ulong performanceCounterPosition
        );

        [PreserveSig]
        int ReleaseBuffer(uint frames);

        [PreserveSig]
        int GetNextPacketSize(out uint frames);
    }

    private sealed class AudioLoopbackMeter : IDisposable
    {
        private IMMDeviceEnumerator enumerator;
        private IMMDevice device;
        private IAudioClient audioClient;
        private IAudioCaptureClient captureClient;
        private WaveFormatEx format;
        private bool floatingPoint;
        private bool started;

        public int SampleRate
        {
            get { return (int)format.SamplesPerSecond; }
        }

        public int Channels
        {
            get { return format.Channels; }
        }

        public AudioLoopbackMeter()
        {
            enumerator = (IMMDeviceEnumerator)new MMDeviceEnumeratorComObject();
            CheckResult(
                enumerator.GetDefaultAudioEndpoint(EDataFlow.Render, ERole.Multimedia, out device),
                "O dispositivo de audio padrao nao foi localizado."
            );

            Guid audioClientId = new Guid("1CB9AD4C-DBFA-4c32-B178-C2F568A703B2");
            object audioClientObject;
            CheckResult(
                device.Activate(ref audioClientId, 23, IntPtr.Zero, out audioClientObject),
                "Nao foi possivel abrir a saida de audio do Windows."
            );
            audioClient = (IAudioClient)audioClientObject;

            IntPtr formatPointer;
            CheckResult(
                audioClient.GetMixFormat(out formatPointer),
                "O formato de audio do Windows nao foi reconhecido."
            );
            try
            {
                format = (WaveFormatEx)Marshal.PtrToStructure(formatPointer, typeof(WaveFormatEx));
                int subFormat = format.FormatTag == 0xFFFE && format.ExtraSize >= 22
                    ? Marshal.ReadInt32(formatPointer, 24)
                    : 0;
                floatingPoint = format.FormatTag == 3 || subFormat == 3;
                CheckResult(
                    audioClient.Initialize(
                        AudioClientShareMode.Shared,
                        AudioClientStreamFlags.Loopback,
                        1000000,
                        0,
                        formatPointer,
                        IntPtr.Zero
                    ),
                    "A captura interna de audio (WASAPI) nao iniciou."
                );
            }
            finally
            {
                Marshal.FreeCoTaskMem(formatPointer);
            }

            Guid captureClientId = new Guid("C8ADBD64-E71E-48A0-A4DE-185C395CD317");
            object captureClientObject;
            CheckResult(
                audioClient.GetService(ref captureClientId, out captureClientObject),
                "O monitor de volume do Windows nao iniciou."
            );
            captureClient = (IAudioCaptureClient)captureClientObject;
            CheckResult(audioClient.Start(), "O fluxo de audio nao iniciou.");
            started = true;
        }

        public double ReadLevel()
        {
            double sumSquares = 0;
            double peak = 0;
            long sampleCount = 0;
            uint packetFrames;
            CheckResult(captureClient.GetNextPacketSize(out packetFrames), "Falha ao ler o audio.");

            while (packetFrames > 0)
            {
                IntPtr data;
                uint frames;
                AudioClientBufferFlags flags;
                ulong devicePosition;
                ulong performanceCounterPosition;
                CheckResult(
                    captureClient.GetBuffer(
                        out data,
                        out frames,
                        out flags,
                        out devicePosition,
                        out performanceCounterPosition
                    ),
                    "Falha ao receber amostras de audio."
                );

                try
                {
                    if ((flags & AudioClientBufferFlags.Silent) == 0 && data != IntPtr.Zero)
                    {
                        ReadSamples(data, frames, ref sumSquares, ref peak, ref sampleCount);
                    }
                }
                finally
                {
                    captureClient.ReleaseBuffer(frames);
                }

                CheckResult(captureClient.GetNextPacketSize(out packetFrames), "Falha ao continuar o audio.");
            }

            if (sampleCount <= 0) return 0;
            double rootMeanSquare = Math.Sqrt(sumSquares / sampleCount);
            return Math.Min(1.0, Math.Max(peak, rootMeanSquare * 2.2));
        }

        private void ReadSamples(
            IntPtr data,
            uint frames,
            ref double sumSquares,
            ref double peak,
            ref long sampleCount
        )
        {
            int channels = Math.Max(1, (int)format.Channels);
            int samples = checked((int)frames * channels);
            int bytesPerSample = format.BlockAlign / channels;

            if (floatingPoint && bytesPerSample == 4)
            {
                var values = new float[samples];
                Marshal.Copy(data, values, 0, values.Length);
                for (int index = 0; index < values.Length; index++)
                {
                    double value = Math.Abs(values[index]);
                    if (Double.IsNaN(value) || Double.IsInfinity(value)) continue;
                    peak = Math.Max(peak, value);
                    sumSquares += value * value;
                    sampleCount++;
                }
                return;
            }

            for (int index = 0; index < samples; index++)
            {
                double value;
                int offset = index * bytesPerSample;
                if (bytesPerSample == 2)
                {
                    value = Marshal.ReadInt16(data, offset) / 32768.0;
                }
                else if (bytesPerSample == 4)
                {
                    value = Marshal.ReadInt32(data, offset) / 2147483648.0;
                }
                else if (bytesPerSample == 3)
                {
                    int raw =
                        Marshal.ReadByte(data, offset) |
                        Marshal.ReadByte(data, offset + 1) << 8 |
                        Marshal.ReadByte(data, offset + 2) << 16;
                    if ((raw & 0x800000) != 0) raw |= unchecked((int)0xFF000000);
                    value = raw / 8388608.0;
                }
                else
                {
                    value = (Marshal.ReadByte(data, offset) - 128) / 128.0;
                }

                value = Math.Abs(value);
                peak = Math.Max(peak, value);
                sumSquares += value * value;
                sampleCount++;
            }
        }

        public void Dispose()
        {
            if (started && audioClient != null)
            {
                try { audioClient.Stop(); } catch { }
                started = false;
            }

            ReleaseCom(captureClient);
            ReleaseCom(audioClient);
            ReleaseCom(device);
            ReleaseCom(enumerator);
            captureClient = null;
            audioClient = null;
            device = null;
            enumerator = null;
        }

        private static void ReleaseCom(object instance)
        {
            if (instance != null && Marshal.IsComObject(instance))
            {
                try { Marshal.FinalReleaseComObject(instance); } catch { }
            }
        }

        private static void CheckResult(int result, string message)
        {
            if (result < 0)
            {
                throw new InvalidOperationException(
                    message + " HRESULT=0x" + result.ToString("x8", CultureInfo.InvariantCulture)
                );
            }
        }
    }

    private sealed class Transfer
    {
        public string Command;
        public int Written;
        public int Read;
        public string Response;
    }

    private sealed class AttackInterface
    {
        public string Path;
        public int FeatureReportLength;
        public string ObjectName;
    }

    private static int Main(string[] args)
    {
        try
        {
            string action = args.Length > 0 ? args[0].ToLowerInvariant() : "status";
            if (action.StartsWith("attack-", StringComparison.OrdinalIgnoreCase))
            {
                return HandleAttackShark(action, args);
            }

            SetDllDirectory(@"C:\SONIX\GamingLightControl\Bin\GL");
            int foundFeature = FindDeviceWithID(VendorId, ProductId, 0);
            int foundInput = FindDeviceWithID(VendorId, ProductId, 1);
            int foundOutput = FindDeviceWithID(VendorId, ProductId, 2);
            int found = Math.Max(foundFeature, Math.Max(foundInput, foundOutput));
            bool vendorAppOpen = Process.GetProcessesByName("GamingLightControl").Length > 0;

            if (action == "status")
            {
                WriteJson(
                    found > 0,
                    "status",
                    found > 0 ? "Controladora SOYO/SONIX localizada." : "Controladora SOYO/SONIX não localizada.",
                    found,
                    vendorAppOpen,
                    null
                );
                return found > 0 ? 0 : 2;
            }

            if (found <= 0)
            {
                WriteJson(false, action, "Controladora USB 0C45:7125 não localizada.", found, vendorAppOpen, null);
                return 2;
            }

            if (vendorAppOpen)
            {
                WriteJson(false, action, "Feche o Gaming Light Control para liberar a controladora.", found, true, null);
                return 3;
            }

            var options = ParseOptions(args);
            if (action == "music-stream")
            {
                return RunMusicStream(options);
            }

            if (action == "self-test")
            {
                var diagnostics = new List<Transfer>();
                bool ok = RoundTrip(Command(0x19), diagnostics);
                WriteJson(
                    ok,
                    action,
                    ok ? "Comunicação USB confirmada pela controladora." : "A controladora não respondeu ao diagnóstico.",
                    found,
                    false,
                    diagnostics
                );
                return ok ? 0 : 4;
            }

            if (action != "apply")
            {
                WriteJson(false, action, "Comando desconhecido.", found, vendorAppOpen, null);
                return 1;
            }

            string modeName = GetOption(options, "mode", "static").ToLowerInvariant();
            byte mode = ModeCode(modeName);
            byte[] primary = ParseColor(GetOption(options, "color", "#00D9FF"));
            byte[] secondary = ParseColor(GetOption(options, "color2", "#7C3AED"));
            int brightnessPercent = Clamp(ParseInt(GetOption(options, "brightness", "100")), 0, 100);
            int speedPercent = Clamp(ParseInt(GetOption(options, "speed", "50")), 0, 100);
            bool right = GetOption(options, "direction", "left").Equals("right", StringComparison.OrdinalIgnoreCase);

            var transfers = new List<Transfer>();
            bool success = Apply(mode, primary, secondary, brightnessPercent, speedPercent, right, transfers);
            WriteJson(
                success,
                action,
                success ? "Efeito enviado e confirmado pela controladora." : "A controladora não confirmou todos os comandos.",
                found,
                false,
                transfers
            );
            return success ? 0 : 4;
        }
        catch (Exception exception)
        {
            Console.WriteLine(
                "{\"ok\":false,\"action\":\"error\",\"message\":\"" +
                Escape(exception.Message) +
                "\",\"error\":\"" +
                Escape(exception.GetType().Name) +
                "\"}"
            );
            return 10;
        }
    }

    private static bool Apply(
        byte mode,
        byte[] primary,
        byte[] secondary,
        int brightnessPercent,
        int speedPercent,
        bool right,
        List<Transfer> transfers
    )
    {
        bool ok = true;

        byte[] selectMode = Command(0x60);
        selectMode[2] = mode;
        selectMode[8] = 1;

        byte[] selectTarget = Command(0xD2);
        selectTarget[8] = 1;

        byte[] unlock = Command(0xB1);
        unlock[8] = 1;

        ok &= RoundTrip(Command(0xF3, 0x07), transfers);
        ok &= RoundTrip(selectMode, transfers);
        ok &= RoundTrip(Command(0x02), transfers);
        ok &= RoundTrip(selectTarget, transfers);
        ok &= RoundTrip(Command(0x02), transfers);
        ok &= RoundTrip(Command(0xAB), transfers);

        byte[] nonce = new byte[PacketSize];
        using (var random = RandomNumberGenerator.Create())
        {
            random.GetBytes(nonce);
        }
        ok &= WriteOnly(nonce, transfers, "nonce");

        ok &= RoundTrip(Command(0x02), transfers);
        ok &= RoundTrip(unlock, transfers);

        byte[] config = new byte[PacketSize];
        config[0] = mode;
        config[1] = primary[0];
        config[2] = primary[1];
        config[3] = primary[2];
        config[4] = 0;
        config[5] = secondary[0];
        config[6] = secondary[1];
        config[7] = secondary[2];
        config[58] = BrightnessValue(brightnessPercent);
        config[59] = SpeedValue(speedPercent);
        config[60] = right ? (byte)1 : (byte)0;
        config[62] = 0xAA;
        config[63] = 0x55;
        ok &= WriteOnly(config, transfers, "config");

        ok &= RoundTrip(Command(0x02), transfers);
        return ok;
    }

    private static int RunMusicStream(Dictionary<string, string> options)
    {
        byte[] primary = ParseColor(GetOption(options, "color", "#00D9FF"));
        byte[] secondary = ParseColor(GetOption(options, "color2", "#7C3AED"));
        int brightness = Clamp(ParseInt(GetOption(options, "brightness", "100")), 0, 100);
        int sensitivity = Clamp(ParseInt(GetOption(options, "sensitivity", "72")), 0, 100);
        int durationSeconds = Clamp(ParseInt(GetOption(options, "duration", "0")), 0, 3600);
        int parentProcessId = Clamp(ParseInt(GetOption(options, "parent-pid", "0")), 0, Int32.MaxValue);
        string style = GetOption(options, "style", "spectrum").ToLowerInvariant();
        if (style != "bass" && style != "pulse" && style != "spectrum") style = "spectrum";

        var transfers = new List<Transfer>();
        using (var meter = new AudioLoopbackMeter())
        {
            // Music Rhythm does not use the regular effect configuration
            // transaction. The official SONIX app enters its direct-LED
            // streaming mode with 04 F1 07 and then pushes three RGB pages.
            if (!RoundTrip(Command(0xF1, 0x07), transfers))
            {
                WriteJson(false, "music-stream", "A controladora recusou o modo de audio.", 1, false, transfers);
                return 4;
            }

            Console.WriteLine(
                "{\"ok\":true,\"action\":\"music-stream\",\"message\":\"Audio do Windows ativo.\"," +
                "\"sampleRate\":" + meter.SampleRate.ToString(CultureInfo.InvariantCulture) +
                ",\"channels\":" + meter.Channels.ToString(CultureInfo.InvariantCulture) +
                ",\"style\":\"" + Escape(style) + "\"}"
            );
            Console.Out.Flush();

            DateTime startedAt = DateTime.UtcNow;
            double smoothedLevel = 0;
            double maximumRawLevel = 0;
            double maximumOutputLevel = 0;
            int framesWritten = 0;
            bool writesOk = WriteMusicFrame(0, primary, secondary, brightness, style);

            while (writesOk)
            {
                if (durationSeconds > 0 && (DateTime.UtcNow - startedAt).TotalSeconds >= durationSeconds)
                {
                    break;
                }
                if (parentProcessId > 0 && !ProcessIsAlive(parentProcessId))
                {
                    break;
                }

                double rawLevel = meter.ReadLevel();
                maximumRawLevel = Math.Max(maximumRawLevel, rawLevel);
                double gain = 0.8 + sensitivity * 0.074;
                double targetLevel = Math.Max(0, Math.Min(1, (rawLevel - 0.0025) * gain));
                smoothedLevel = targetLevel >= smoothedLevel
                    ? smoothedLevel * 0.22 + targetLevel * 0.78
                    : smoothedLevel * 0.84 + targetLevel * 0.16;
                maximumOutputLevel = Math.Max(maximumOutputLevel, smoothedLevel);

                writesOk = WriteMusicFrame(smoothedLevel, primary, secondary, brightness, style);
                framesWritten++;
                Thread.Sleep(27);
            }

            WriteMusicFrame(0, primary, secondary, brightness, style);
            Console.WriteLine(
                "{\"ok\":" + (writesOk ? "true" : "false") +
                ",\"action\":\"music-stream-ended\"" +
                ",\"frames\":" + framesWritten.ToString(CultureInfo.InvariantCulture) +
                ",\"maxRawLevel\":" + maximumRawLevel.ToString("0.0000", CultureInfo.InvariantCulture) +
                ",\"maxOutputLevel\":" + maximumOutputLevel.ToString("0.0000", CultureInfo.InvariantCulture) +
                "}"
            );
            Console.Out.Flush();
            return writesOk ? 0 : 4;
        }
    }

    private static bool ProcessIsAlive(int processId)
    {
        try
        {
            using (Process process = Process.GetProcessById(processId))
            {
                return !process.HasExited;
            }
        }
        catch
        {
            return false;
        }
    }

    private static bool WriteMusicFrame(
        double level,
        byte[] primary,
        byte[] secondary,
        int brightnessPercent,
        string style
    )
    {
        const int totalLeds = 60;
        byte[,] colors = new byte[totalLeds, 3];
        int illuminated = Clamp((int)Math.Round(level * totalLeds), 0, totalLeds);
        double brightness = brightnessPercent / 100.0;

        for (int index = 0; index < totalLeds; index++)
        {
            byte[] color;
            double intensity = brightness;
            if (style == "spectrum")
            {
                double hue = (240.0 + index * 3.0) % 360.0;
                color = HsvToRgb(hue, 1, 1);
                if (index >= illuminated) intensity = 0;
            }
            else if (style == "pulse")
            {
                double amount = totalLeds <= 1 ? 0 : index / (double)(totalLeds - 1);
                color = BlendColor(primary, secondary, amount);
                intensity *= level;
            }
            else
            {
                color = primary;
                if (index >= illuminated) intensity = 0;
            }

            colors[index, 0] = (byte)Math.Round(color[0] * intensity);
            colors[index, 1] = (byte)Math.Round(color[1] * intensity);
            colors[index, 2] = (byte)Math.Round(color[2] * intensity);
        }

        bool success = true;
        for (int page = 0; page < 3; page++)
        {
            byte[] packet = new byte[PacketSize];
            packet[0] = 0x81;
            packet[1] = 0;
            packet[2] = (byte)(page + 1);
            packet[3] = 0;
            for (int led = 0; led < 20; led++)
            {
                int source = page * 20 + led;
                int target = 4 + led * 3;
                packet[target] = colors[source, 0];
                packet[target + 1] = colors[source, 1];
                packet[target + 2] = colors[source, 2];
            }

            success &= HIDReportOut2(0, packet, packet.Length) > 0;
            Thread.Sleep(1);
        }
        return success;
    }

    private static byte[] BlendColor(byte[] first, byte[] second, double amount)
    {
        double clamped = Math.Max(0, Math.Min(1, amount));
        return new[]
        {
            (byte)Math.Round(first[0] + (second[0] - first[0]) * clamped),
            (byte)Math.Round(first[1] + (second[1] - first[1]) * clamped),
            (byte)Math.Round(first[2] + (second[2] - first[2]) * clamped)
        };
    }

    private static byte[] HsvToRgb(double hue, double saturation, double value)
    {
        double chroma = value * saturation;
        double section = hue / 60.0;
        double x = chroma * (1 - Math.Abs(section % 2 - 1));
        double red = 0;
        double green = 0;
        double blue = 0;

        if (section < 1) { red = chroma; green = x; }
        else if (section < 2) { red = x; green = chroma; }
        else if (section < 3) { green = chroma; blue = x; }
        else if (section < 4) { green = x; blue = chroma; }
        else if (section < 5) { red = x; blue = chroma; }
        else { red = chroma; blue = x; }

        double match = value - chroma;
        return new[]
        {
            (byte)Math.Round((red + match) * 255),
            (byte)Math.Round((green + match) * 255),
            (byte)Math.Round((blue + match) * 255)
        };
    }

    private static bool RoundTrip(byte[] packet, List<Transfer> transfers)
    {
        int written = HIDReportOut(0, packet, packet.Length);
        Thread.Sleep(8);
        byte[] response = new byte[PacketSize];
        int read = HIDReportIn(0, response, response.Length);
        transfers.Add(new Transfer
        {
            Command = Hex(packet, 4),
            Written = written,
            Read = read,
            Response = Hex(response, 8)
        });
        bool commandMatches = response[0] == packet[0] && response[1] == packet[1];
        bool acknowledgementMatches = packet[1] == 0x02 || response[3] == 1;
        return written > 0 && read == PacketSize && commandMatches && acknowledgementMatches;
    }

    private static bool WriteOnly(byte[] packet, List<Transfer> transfers, string label)
    {
        int written = HIDReportOut(0, packet, packet.Length);
        Thread.Sleep(8);
        transfers.Add(new Transfer
        {
            Command = label + ":" + Hex(packet, 8),
            Written = written,
            Read = 0,
            Response = ""
        });
        return written > 0;
    }

    private static byte[] Command(params byte[] values)
    {
        byte[] packet = new byte[PacketSize];
        packet[0] = 0x04;
        for (int index = 0; index < values.Length && index + 1 < packet.Length; index++)
        {
            packet[index + 1] = values[index];
        }
        return packet;
    }

    private static byte ModeCode(string mode)
    {
        switch (mode)
        {
            case "breathing": return 0x01;
            case "music":
            case "music rhythm":
            case "audio": return 0x06;
            case "spectrum":
            case "rainbow": return 0x03;
            case "static": return 0x04;
            case "wave": return 0x05;
            case "heartbeat":
            case "heart": return 0x07;
            case "marquee": return 0x10;
            case "off": return 0x00;
            default: throw new ArgumentException("Modo não suportado: " + mode);
        }
    }

    private static int HandleAttackShark(string action, string[] args)
    {
        if (action == "attack-interfaces")
        {
            WriteAttackInterfacesJson(EnumerateAttackSharkInterfaces());
            return 0;
        }

        string devicePath = FindAttackSharkPath();
        bool driverAppOpen = Process.GetProcessesByName("Attack Shark Driver v4").Length > 0;

        if (action == "attack-status")
        {
            WriteAttackJson(
                !String.IsNullOrEmpty(devicePath),
                action,
                !String.IsNullOrEmpty(devicePath)
                    ? "Attack Shark K86 localizado."
                    : "Attack Shark K86 nao localizado.",
                driverAppOpen,
                devicePath,
                null
            );
            return !String.IsNullOrEmpty(devicePath) ? 0 : 2;
        }

        if (action != "attack-apply")
        {
            WriteAttackJson(false, action, "Comando Attack Shark desconhecido.", driverAppOpen, devicePath, null);
            return 1;
        }

        if (String.IsNullOrEmpty(devicePath))
        {
            WriteAttackJson(false, action, "Attack Shark K86 USB 3151:4015 nao localizado.", driverAppOpen, null, null);
            return 2;
        }

        if (driverAppOpen)
        {
            WriteAttackJson(
                false,
                action,
                "Feche o Attack Shark Driver v4 para liberar o teclado.",
                true,
                devicePath,
                null
            );
            return 3;
        }

        Dictionary<string, string> options = ParseOptions(args);
        string modeName = GetOption(options, "mode", "static").ToLowerInvariant();
        byte[] color = ParseColor(GetOption(options, "color", "#00D9FF"));
        int brightness = Clamp(ParseInt(GetOption(options, "brightness", "100")), 0, 100);
        int speed = Clamp(ParseInt(GetOption(options, "speed", "50")), 0, 100);
        string musicStyle = GetOption(options, "music-style", "spectrum").ToLowerInvariant();
        byte[] packet = AttackSharkPacket(modeName, color, brightness, speed, musicStyle);

        // The K86 feature collection advertises 67 bytes. The first byte is
        // report ID 0, followed by the 64-byte command and two zero padding
        // bytes. HidD_SetFeature rejects shorter reports even when it returns a
        // usable handle.
        byte[] featureReport = new byte[AttackSharkFeatureReportLength];
        featureReport[0] = 0;
        Buffer.BlockCopy(packet, 0, featureReport, 1, packet.Length);

        bool success = false;
        int nativeError = 0;
        using (
            SafeFileHandle device = CreateFile(
                devicePath,
                GenericRead | GenericWrite,
                FileShareRead | FileShareWrite,
                IntPtr.Zero,
                OpenExisting,
                0,
                IntPtr.Zero
            )
        )
        {
            if (!device.IsInvalid)
            {
                success = HidD_SetFeature(device, featureReport, featureReport.Length);
                if (!success) nativeError = Marshal.GetLastWin32Error();
            }
            else
            {
                nativeError = Marshal.GetLastWin32Error();
            }
        }

        WriteAttackJson(
            success,
            action,
            success
                ? "Efeito enviado ao Attack Shark K86."
                : "O Attack Shark K86 nao aceitou o comando HID.",
            false,
            devicePath,
            packet,
            nativeError
        );
        return success ? 0 : 4;
    }

    private static string FindAttackSharkPath()
    {
        List<AttackInterface> interfaces = EnumerateAttackSharkInterfaces();
        foreach (AttackInterface item in interfaces)
        {
            if (item.Path.IndexOf("&mi_02", StringComparison.OrdinalIgnoreCase) >= 0) return item.Path;
        }
        foreach (AttackInterface item in interfaces)
        {
            if (item.FeatureReportLength > 0) return item.Path;
        }
        return interfaces.Count > 0 ? interfaces[0].Path : null;
    }

    private static List<AttackInterface> EnumerateAttackSharkInterfaces()
    {
        var matches = new List<AttackInterface>();
        Guid hidGuid;
        HidD_GetHidGuid(out hidGuid);
        IntPtr infoSet = SetupDiGetClassDevs(
            ref hidGuid,
            null,
            IntPtr.Zero,
            DigcfPresent | DigcfDeviceInterface
        );
        if (infoSet == new IntPtr(-1)) return matches;

        try
        {
            uint index = 0;
            while (true)
            {
                SpDeviceInterfaceData interfaceData = new SpDeviceInterfaceData();
                interfaceData.Size = Marshal.SizeOf(typeof(SpDeviceInterfaceData));
                if (!SetupDiEnumDeviceInterfaces(infoSet, IntPtr.Zero, ref hidGuid, index, ref interfaceData))
                {
                    break;
                }
                index++;

                int requiredSize;
                SetupDiGetDeviceInterfaceDetail(
                    infoSet,
                    ref interfaceData,
                    IntPtr.Zero,
                    0,
                    out requiredSize,
                    IntPtr.Zero
                );
                if (requiredSize <= 0) continue;

                IntPtr detailBuffer = Marshal.AllocHGlobal(requiredSize);
                try
                {
                    Marshal.WriteInt32(detailBuffer, IntPtr.Size == 8 ? 8 : 6);
                    if (
                        !SetupDiGetDeviceInterfaceDetail(
                            infoSet,
                            ref interfaceData,
                            detailBuffer,
                            requiredSize,
                            out requiredSize,
                            IntPtr.Zero
                        )
                    )
                    {
                        continue;
                    }

                    int pathOffset = IntPtr.Size == 8 ? 8 : 4;
                    string path = Marshal.PtrToStringAuto(IntPtr.Add(detailBuffer, pathOffset));
                    if (String.IsNullOrEmpty(path)) continue;
                    string normalized = path.ToLowerInvariant();
                    string identity =
                        "vid_" + AttackSharkVendorId.ToString("x4") +
                        "&pid_" + AttackSharkProductId.ToString("x4");
                    if (!normalized.Contains(identity)) continue;
                    matches.Add(new AttackInterface
                    {
                        Path = path,
                        FeatureReportLength = GetFeatureReportLength(path),
                        ObjectName = GetObjectName(path)
                    });
                }
                finally
                {
                    Marshal.FreeHGlobal(detailBuffer);
                }
            }
        }
        finally
        {
            SetupDiDestroyDeviceInfoList(infoSet);
        }
        return matches;
    }

    private static int GetFeatureReportLength(string devicePath)
    {
        using (
            SafeFileHandle device = CreateFile(
                devicePath,
                0,
                FileShareRead | FileShareWrite,
                IntPtr.Zero,
                OpenExisting,
                0,
                IntPtr.Zero
            )
        )
        {
            if (device.IsInvalid) return 0;

            IntPtr preparsedData;
            if (!HidD_GetPreparsedData(device, out preparsedData) || preparsedData == IntPtr.Zero)
            {
                return 0;
            }

            try
            {
                HidpCaps capabilities;
                int status = HidP_GetCaps(preparsedData, out capabilities);
                return status == 0x00110000 ? capabilities.FeatureReportByteLength : 0;
            }
            finally
            {
                HidD_FreePreparsedData(preparsedData);
            }
        }
    }

    private static string GetObjectName(string devicePath)
    {
        using (
            SafeFileHandle device = CreateFile(
                devicePath,
                0,
                FileShareRead | FileShareWrite,
                IntPtr.Zero,
                OpenExisting,
                0,
                IntPtr.Zero
            )
        )
        {
            if (device.IsInvalid) return "";
            IntPtr buffer = Marshal.AllocHGlobal(8192);
            try
            {
                int returnedLength;
                int status = NtQueryObject(device, 1, buffer, 8192, out returnedLength);
                if (status != 0) return "";
                int stringLength = (ushort)Marshal.ReadInt16(buffer);
                int pointerOffset = IntPtr.Size == 8 ? 8 : 4;
                IntPtr stringPointer = Marshal.ReadIntPtr(IntPtr.Add(buffer, pointerOffset));
                return stringPointer == IntPtr.Zero || stringLength <= 0
                    ? ""
                    : Marshal.PtrToStringUni(stringPointer, stringLength / 2);
            }
            finally
            {
                Marshal.FreeHGlobal(buffer);
            }
        }
    }

    private static byte[] AttackSharkPacket(
        string mode,
        byte[] color,
        int brightnessPercent,
        int speedPercent,
        string musicStyle
    )
    {
        byte modeCode;
        switch (mode)
        {
            case "off": modeCode = 0; break;
            case "static":
            case "direct": modeCode = 1; break;
            case "breathing":
            case "heartbeat":
            case "heart": modeCode = 2; break;
            case "spectrum":
            case "rainbow": modeCode = 3; break;
            case "wave": modeCode = 4; break;
            case "ripple": modeCode = 5; break;
            case "starlight":
            case "raindrop": modeCode = 6; break;
            case "reactive":
            case "keypress": modeCode = 8; break;
            case "sine":
            case "sine wave": modeCode = 10; break;
            case "meteor": modeCode = 18; break;
            case "marquee":
            case "snake": modeCode = 7; break;
            case "music":
            case "audio":
            case "music rhythm": modeCode = 22; break;
            case "gradient": modeCode = 16; break;
            default: throw new ArgumentException("Modo Attack Shark nao suportado: " + mode);
        }

        int speedLevel = Clamp((int)Math.Round(speedPercent * 4 / 100.0), 0, 4);
        int brightnessLevel = Clamp((int)Math.Round(brightnessPercent * 4 / 100.0), 0, 4);
        bool isMusic = modeCode == 20 || modeCode == 22;
        int option = musicStyle == "pulse" ? 1 : 0;
        int colorBehavior = isMusic
            ? (musicStyle == "spectrum" ? 0 : 4)
            : (modeCode == 3 ? 8 : 7);

        byte[] packet = new byte[PacketSize];
        packet[0] = 7;
        packet[1] = modeCode;
        packet[2] = (byte)(5 - speedLevel);
        packet[3] = (byte)brightnessLevel;
        packet[4] = (byte)((isMusic ? option << 4 : 0) | colorBehavior);
        packet[5] = color[0];
        packet[6] = color[1];
        packet[7] = color[2];

        int sum = 0;
        for (int index = 0; index < 8; index++) sum += packet[index];
        packet[8] = unchecked((byte)(255 - (sum & 255)));
        return packet;
    }

    private static void WriteAttackJson(
        bool ok,
        string action,
        string message,
        bool driverAppOpen,
        string devicePath,
        byte[] packet,
        int nativeError = 0
    )
    {
        Console.Write("{\"ok\":" + (ok ? "true" : "false"));
        Console.Write(",\"action\":\"" + Escape(action) + "\"");
        Console.Write(",\"message\":\"" + Escape(message) + "\"");
        Console.Write(",\"devices\":" + (String.IsNullOrEmpty(devicePath) ? "0" : "1"));
        Console.Write(",\"driverAppOpen\":" + (driverAppOpen ? "true" : "false"));
        Console.Write(",\"device\":\"Attack Shark K86\"");
        Console.Write(",\"usb\":\"3151:4015\"");
        if (packet != null) Console.Write(",\"packet\":\"" + Escape(Hex(packet, 12)) + "\"");
        if (nativeError != 0) Console.Write(",\"nativeError\":" + nativeError.ToString(CultureInfo.InvariantCulture));
        Console.WriteLine("}");
    }

    private static void WriteAttackInterfacesJson(List<AttackInterface> interfaces)
    {
        Console.Write("{\"ok\":true,\"action\":\"attack-interfaces\",\"interfaces\":[");
        for (int index = 0; index < interfaces.Count; index++)
        {
            if (index > 0) Console.Write(",");
            AttackInterface item = interfaces[index];
            Console.Write(
                "{\"path\":\"" + Escape(item.Path) +
                "\",\"objectName\":\"" + Escape(item.ObjectName) +
                "\",\"featureReportLength\":" +
                item.FeatureReportLength.ToString(CultureInfo.InvariantCulture) +
                "}"
            );
        }
        Console.WriteLine("]}");
    }

    private static byte BrightnessValue(int percent)
    {
        byte[] levels = { 0, 45, 60, 75, 90, 105, 120, 135, 150, 165, 180, 195, 210, 225, 240, 255 };
        int index = (int)Math.Round(percent * (levels.Length - 1) / 100.0);
        return levels[Clamp(index, 0, levels.Length - 1)];
    }

    private static byte SpeedValue(int percent)
    {
        byte[] levels = { 38, 36, 34, 32, 30, 28, 26, 24, 22, 20, 18, 16, 14, 12, 10, 8 };
        int index = (int)Math.Round(percent * (levels.Length - 1) / 100.0);
        return levels[Clamp(index, 0, levels.Length - 1)];
    }

    private static byte[] ParseColor(string color)
    {
        string value = color.Trim().TrimStart('#');
        if (value.Length != 6)
        {
            throw new ArgumentException("Cor inválida: " + color);
        }
        return new[]
        {
            byte.Parse(value.Substring(0, 2), NumberStyles.HexNumber, CultureInfo.InvariantCulture),
            byte.Parse(value.Substring(2, 2), NumberStyles.HexNumber, CultureInfo.InvariantCulture),
            byte.Parse(value.Substring(4, 2), NumberStyles.HexNumber, CultureInfo.InvariantCulture)
        };
    }

    private static Dictionary<string, string> ParseOptions(string[] args)
    {
        var options = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
        for (int index = 1; index < args.Length; index++)
        {
            string item = args[index];
            int separator = item.IndexOf('=');
            if (separator > 0)
            {
                options[item.Substring(0, separator).TrimStart('-', '/')] = item.Substring(separator + 1);
            }
        }
        return options;
    }

    private static string GetOption(Dictionary<string, string> options, string name, string fallback)
    {
        string value;
        return options.TryGetValue(name, out value) ? value : fallback;
    }

    private static int ParseInt(string value)
    {
        int parsed;
        if (!int.TryParse(value, NumberStyles.Integer, CultureInfo.InvariantCulture, out parsed))
        {
            throw new ArgumentException("Número inválido: " + value);
        }
        return parsed;
    }

    private static int Clamp(int value, int minimum, int maximum)
    {
        return Math.Max(minimum, Math.Min(maximum, value));
    }

    private static string Hex(byte[] bytes, int count)
    {
        int length = Math.Min(count, bytes.Length);
        var parts = new string[length];
        for (int index = 0; index < length; index++)
        {
            parts[index] = bytes[index].ToString("x2", CultureInfo.InvariantCulture);
        }
        return string.Join(" ", parts);
    }

    private static void WriteJson(
        bool ok,
        string action,
        string message,
        int devices,
        bool vendorAppOpen,
        List<Transfer> transfers
    )
    {
        Console.Write("{\"ok\":" + (ok ? "true" : "false"));
        Console.Write(",\"action\":\"" + Escape(action) + "\"");
        Console.Write(",\"message\":\"" + Escape(message) + "\"");
        Console.Write(",\"devices\":" + devices.ToString(CultureInfo.InvariantCulture));
        Console.Write(",\"vendorAppOpen\":" + (vendorAppOpen ? "true" : "false"));
        if (transfers != null)
        {
            Console.Write(",\"transfers\":[");
            for (int index = 0; index < transfers.Count; index++)
            {
                if (index > 0) Console.Write(",");
                Transfer transfer = transfers[index];
                Console.Write(
                    "{\"command\":\"" + Escape(transfer.Command) +
                    "\",\"written\":" + transfer.Written.ToString(CultureInfo.InvariantCulture) +
                    ",\"read\":" + transfer.Read.ToString(CultureInfo.InvariantCulture) +
                    ",\"response\":\"" + Escape(transfer.Response) + "\"}"
                );
            }
            Console.Write("]");
        }
        Console.WriteLine("}");
    }

    private static string Escape(string value)
    {
        return (value ?? "")
            .Replace("\\", "\\\\")
            .Replace("\"", "\\\"")
            .Replace("\r", "\\r")
            .Replace("\n", "\\n");
    }
}
