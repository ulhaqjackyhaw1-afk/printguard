using System.Runtime.InteropServices;
using System.Text;
using PrintGuard.QueueManager.Native;

namespace PrintGuard.QueueManager;

public record SpoolerJobDetail(
    int JobId,
    string PrinterName,
    string MachineName,
    string UserName,
    string DocumentName,
    int TotalPages,
    int PagesPrinted,
    int StatusFlags,
    DateTime SubmittedTime,
    string ColorMode = "MONO",
    int Copies = 1
);

public class SpoolerManager
{
    public List<string> GetInstalledPrinterNames()
    {
        var printers = new List<string>();
        int flags = WinSpool.PRINTER_ENUM_LOCAL | WinSpool.PRINTER_ENUM_CONNECTIONS;
        WinSpool.EnumPrinters(flags, null, 2, IntPtr.Zero, 0, out int bytesNeeded, out _);
        if (bytesNeeded == 0) return printers;

        var pBuf = Marshal.AllocHGlobal(bytesNeeded);
        try
        {
            if (WinSpool.EnumPrinters(flags, null, 2, pBuf, bytesNeeded, out _, out int count))
            {
                var structSize = Marshal.SizeOf(typeof(WinSpool.PRINTER_INFO_2));
                for (int i = 0; i < count; i++)
                {
                    var ptr = new IntPtr(pBuf.ToInt64() + (i * structSize));
                    var info = Marshal.PtrToStructure<WinSpool.PRINTER_INFO_2>(ptr);
                    if (!string.IsNullOrWhiteSpace(info.pPrinterName))
                    {
                        printers.Add(info.pPrinterName);
                    }
                }
            }
        }
        finally
        {
            Marshal.FreeHGlobal(pBuf);
        }
        return printers;
    }

    public List<SpoolerJobDetail> GetJobs(string printerName)
    {
        var result = new List<SpoolerJobDetail>();

        // Open with default read-only access (IntPtr.Zero) to avoid locking printer or RPC stalls
        if (!WinSpool.OpenPrinter(printerName, out var hPrinter, IntPtr.Zero))
        {
            return result;
        }

        try
        {
            WinSpool.EnumJobs(hPrinter, 0, 100, 2, IntPtr.Zero, 0, out int bytesNeeded, out int count);
            if (bytesNeeded == 0) return result;

            var pBuf = Marshal.AllocHGlobal(bytesNeeded);
            try
            {
                if (WinSpool.EnumJobs(hPrinter, 0, 100, 2, pBuf, bytesNeeded, out _, out count))
                {
                    var structSize = Marshal.SizeOf(typeof(WinSpool.JOB_INFO_2));
                    for (int i = 0; i < count; i++)
                    {
                        var jobPtr = new IntPtr(pBuf.ToInt64() + (i * structSize));
                        var job = Marshal.PtrToStructure<WinSpool.JOB_INFO_2>(jobPtr);

                        var dt = new DateTime(
                            job.Submitted.wYear,
                            job.Submitted.wMonth,
                            job.Submitted.wDay,
                            job.Submitted.wHour,
                            job.Submitted.wMinute,
                            job.Submitted.wSecond,
                            DateTimeKind.Local
                        );

                        var (colorMode, copies) = ExtractDevModeSettings(job.pDevMode);

                        result.Add(new SpoolerJobDetail(
                            job.JobId,
                            job.pPrinterName ?? printerName,
                            job.pMachineName ?? string.Empty,
                            job.pUserName ?? string.Empty,
                            job.pDocument ?? "Untitled Document",
                            job.TotalPages,
                            job.PagesPrinted,
                            job.Status,
                            dt,
                            colorMode,
                            copies
                        ));
                    }
                }
            }
            finally
            {
                Marshal.FreeHGlobal(pBuf);
            }
        }
        finally
        {
            WinSpool.ClosePrinter(hPrinter);
        }

        return result;
    }

    private static (string ColorMode, int Copies) ExtractDevModeSettings(IntPtr pDevMode)
    {
        if (pDevMode == IntPtr.Zero)
            return ("MONO", 1);

        try
        {
            var devMode = Marshal.PtrToStructure<WinSpool.DEVMODE>(pDevMode);
            var copies = (devMode.dmFields & WinSpool.DM_COPIES) != 0 && devMode.dmCopies > 0
                ? devMode.dmCopies
                : 1;

            if ((devMode.dmFields & WinSpool.DM_COLOR) != 0 && devMode.dmColor == WinSpool.DMCOLOR_MONOCHROME)
                return ("MONO", copies);

            // Windows V4 Class Drivers (e.g. Epson ESC/P-R V4) often store Monochrome/Grayscale
            // in the PrintTicket XML inside DEVMODE's dmDriverExtra while leaving dmColor=2.
            if (devMode.dmDriverExtra > 0 && devMode.dmSize > 0)
            {
                var extraBytes = new byte[devMode.dmDriverExtra];
                Marshal.Copy(IntPtr.Add(pDevMode, devMode.dmSize), extraBytes, 0, devMode.dmDriverExtra);

                var utf8 = Encoding.UTF8.GetString(extraBytes);
                var utf16 = Encoding.Unicode.GetString(extraBytes);

                if (ContainsMonochromeSetting(utf8) || ContainsMonochromeSetting(utf16))
                    return ("MONO", copies);
            }

            var isColor = ((devMode.dmFields & WinSpool.DM_COLOR) != 0 && devMode.dmColor == WinSpool.DMCOLOR_COLOR)
                          || devMode.dmColor == WinSpool.DMCOLOR_COLOR;

            return (isColor ? "COLOR" : "MONO", copies);
        }
        catch
        {
            return ("MONO", 1);
        }
    }

    private static bool ContainsMonochromeSetting(string text)
    {
        return text.Contains("psk:Monochrome", StringComparison.OrdinalIgnoreCase)
               || text.Contains("psk:Grayscale", StringComparison.OrdinalIgnoreCase);
    }

    public bool HoldJob(string printerName, int jobId)
    {
        return SendCommand(printerName, jobId, WinSpool.JOB_CONTROL_PAUSE);
    }

    public bool ReleaseJob(string printerName, int jobId)
    {
        return SendCommand(printerName, jobId, WinSpool.JOB_CONTROL_RESUME);
    }

    public bool CancelJob(string printerName, int jobId)
    {
        return SendCommand(printerName, jobId, WinSpool.JOB_CONTROL_CANCEL) ||
               SendCommand(printerName, jobId, WinSpool.JOB_CONTROL_DELETE);
    }

    private bool SendCommand(string printerName, int jobId, int command)
    {
        int[] accessRights = { 
            WinSpool.PRINTER_ALL_ACCESS, 
            WinSpool.PRINTER_ACCESS_ADMINISTER | WinSpool.PRINTER_ACCESS_USE,
            WinSpool.PRINTER_ACCESS_USE,
            0 
        };

        foreach (var access in accessRights)
        {
            IntPtr hPrinter = IntPtr.Zero;
            bool opened;
            if (access != 0)
            {
                var def = new WinSpool.PRINTER_DEFAULTS { DesiredAccess = access };
                opened = WinSpool.OpenPrinter(printerName, out hPrinter, ref def);
            }
            else
            {
                opened = WinSpool.OpenPrinter(printerName, out hPrinter, IntPtr.Zero);
            }

            if (!opened || hPrinter == IntPtr.Zero) continue;

            try
            {
                if (WinSpool.SetJob(hPrinter, jobId, 0, IntPtr.Zero, command))
                {
                    return true;
                }
            }
            finally
            {
                WinSpool.ClosePrinter(hPrinter);
            }
        }

        return false;
    }
}
