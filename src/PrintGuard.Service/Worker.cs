using System.Diagnostics;
using System.Net.Http.Json;
using PrintGuard.Application.DTOs;
using PrintGuard.Application.Helpers;
using PrintGuard.QueueManager;

namespace PrintGuard.Service;

public class Worker : BackgroundService
{
    private readonly ILogger<Worker> _logger;
    private readonly IConfiguration _config;
    private readonly HttpClient _http;
    private readonly SpoolerManager _spooler;

    private long _computerId;
    private string _deviceToken = string.Empty;
    private readonly HashSet<int> _processedJobs = new();
    private readonly Dictionary<int, Guid> _spoolerToDbJobMap = new();

    public Worker(ILogger<Worker> logger, IConfiguration config)
    {
        _logger = logger;
        _config = config;

        var handler = new HttpClientHandler
        {
            // Bypass SSL check for local intranet self-signed certificates if needed
            ServerCertificateCustomValidationCallback = HttpClientHandler.DangerousAcceptAnyServerCertificateValidator
        };
        var rawUrl = _config["PrintGuard:ApiBaseUrl"] ?? "http://localhost:5000/api/v1/";
        if (!rawUrl.EndsWith("/")) rawUrl += "/";

        _http = new HttpClient(handler)
        {
            BaseAddress = new Uri(rawUrl)
        };
        _logger.LogInformation("Configured API Base URL: {Url}", rawUrl);
        _spooler = new SpoolerManager();
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        _logger.LogInformation("PrintGuard.Service started at: {time}", DateTimeOffset.Now);

        // 1. Register Client Device
        await RegisterDeviceAsync(stoppingToken);

        var pollMs = _config.GetValue<int>("PrintGuard:QueuePollIntervalMs", 800);
        var pollInterval = TimeSpan.FromMilliseconds(Math.Max(200, pollMs));
        var heartbeatInterval = TimeSpan.FromSeconds(_config.GetValue<int>("PrintGuard:HeartbeatIntervalSeconds", 60));
        var lastHeartbeat = DateTime.MinValue;

        var lastPrinterScan = DateTime.MinValue;
        var printerScanInterval = TimeSpan.FromSeconds(30);
        string[] printersToWatch = Array.Empty<string>();

        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                // Heartbeat check
                if (DateTime.UtcNow - lastHeartbeat >= heartbeatInterval)
                {
                    await SendHeartbeatAsync(stoppingToken);
                    lastHeartbeat = DateTime.UtcNow;
                }

                // Spooler Queue Monitoring (cached printer list refreshed every 30s to prevent RPC flood)
                if (DateTime.UtcNow - lastPrinterScan >= printerScanInterval || printersToWatch.Length == 0)
                {
                    var configuredPrinters = _config.GetSection("PrintGuard:WatchedPrinters").Get<string[]>() ?? Array.Empty<string>();
                    if (configuredPrinters.Length > 0)
                    {
                        printersToWatch = configuredPrinters;
                    }
                    else
                    {
                        printersToWatch = _spooler.GetInstalledPrinterNames().ToArray();
                    }
                    lastPrinterScan = DateTime.UtcNow;
                }

                foreach (var printer in printersToWatch)
                {
                    var jobs = _spooler.GetJobs(printer);
                    foreach (var job in jobs)
                    {
                        if (!_processedJobs.Contains(job.JobId))
                        {
                            _logger.LogInformation("New print job detected: JobId={JobId}, Printer={Printer}, Document={Doc}, User={User}, ColorMode={ColorMode}, Copies={Copies}",
                                job.JobId, printer, job.DocumentName, job.UserName, job.ColorMode, job.Copies);

                            // HOLD Job immediately (Fail-closed)
                            var held = _spooler.HoldJob(printer, job.JobId);
                            if (!held)
                            {
                                _logger.LogWarning("Failed to pause job {JobId} on {Printer} (Win32 error: {Error}). Try running PrintGuard.Service as Administrator.",
                                    job.JobId, printer, System.Runtime.InteropServices.Marshal.GetLastWin32Error());
                            }
                            _processedJobs.Add(job.JobId);

                            // Register with Central Server API
                            var dbJobId = await RegisterJobWithServerAsync(printer, job, stoppingToken);
                            if (dbJobId.HasValue)
                            {
                                _spoolerToDbJobMap[job.JobId] = dbJobId.Value;
                                // Launch GUI popup for user
                                TriggerUiPopup(dbJobId.Value, printer, job.DocumentName, job.JobId);
                            }
                        }
                    }
                }

                // Check authorization status for held jobs
                await CheckPendingAuthorizationsAsync(stoppingToken);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error occurred in worker loop");
            }

            await Task.Delay(pollInterval, stoppingToken);
        }
    }

    private async Task RegisterDeviceAsync(CancellationToken ct)
    {
        try
        {
            var hostname = Environment.MachineName;
            var ipAddress = NetworkHelper.GetLocalNetworkIpAddress();
            var request = new RegisterDeviceRequest(
                Hostname: hostname,
                IpAddress: ipAddress,
                WindowsVersion: Environment.OSVersion.ToString(),
                AgentVersion: "1.0.0"
            );

            var res = await _http.PostAsJsonAsync("devices/register", request, ct);
            if (res.IsSuccessStatusCode)
            {
                var body = await res.Content.ReadFromJsonAsync<ApiResponse<RegisterDeviceResponse>>(cancellationToken: ct);
                if (body?.Data != null)
                {
                    _computerId = body.Data.ComputerId;
                    _deviceToken = body.Data.DeviceToken;
                    _logger.LogInformation("Device registered successfully with ID {ComputerId}", _computerId);
                }
            }
            else
            {
                _logger.LogWarning("Device registration HTTP {Code}: {Body}", res.StatusCode, await res.Content.ReadAsStringAsync(ct));
            }
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to register device with central server");
        }
    }

    private async Task SendHeartbeatAsync(CancellationToken ct)
    {
        if (_computerId == 0)
        {
            await RegisterDeviceAsync(ct);
            return;
        }

        try
        {
            var ipAddress = NetworkHelper.GetLocalNetworkIpAddress();
            var req = new HeartbeatRequest(_computerId, _deviceToken, "1.0.0", ipAddress);
            await _http.PostAsJsonAsync("devices/heartbeat", req, ct);
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Failed to send heartbeat");
        }
    }

    private async Task<Guid?> RegisterJobWithServerAsync(string printerName, SpoolerJobDetail job, CancellationToken ct)
    {
        try
        {
            var req = new CreatePrintJobRequest(
                ServerJobId: $"SPOOL-{job.JobId}",
                ComputerId: _computerId,
                PrinterId: 0,
                DocumentName: job.DocumentName,
                TotalPages: job.TotalPages > 0 ? job.TotalPages : 1,
                Copies: job.Copies > 0 ? job.Copies : 1,
                ColorMode: job.ColorMode,
                PrinterName: printerName
            );

            var res = await _http.PostAsJsonAsync("print-jobs", req, ct);
            if (res.IsSuccessStatusCode)
            {
                var body = await res.Content.ReadFromJsonAsync<ApiResponse<PrintJobResponse>>(cancellationToken: ct);
                _logger.LogInformation("Print job registered with Central Server. DB ID: {Id}", body?.Data?.Id);
                return body?.Data?.Id;
            }
            else
            {
                _logger.LogError("Server rejected print job registration (HTTP {Code}): {Body}", res.StatusCode, await res.Content.ReadAsStringAsync(ct));
            }
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to register print job with backend");
        }
        return null;
    }

    private async Task CheckPendingAuthorizationsAsync(CancellationToken ct)
    {
        var activeJobs = _spoolerToDbJobMap.ToList();
        foreach (var kvp in activeJobs)
        {
            var spoolerJobId = kvp.Key;
            var dbJobId = kvp.Value;

            try
            {
                var res = await _http.GetFromJsonAsync<ApiResponse<PrintJobResponse>>($"print-jobs/{dbJobId}", ct);
                if (res?.Data != null)
                {
                    var status = res.Data.Status;
                    if (status == "AUTHORIZED")
                    {
                        _logger.LogInformation("Job {JobId} AUTHORIZED. Releasing to printer...", spoolerJobId);
                        // Release job in Spooler
                        _spooler.ReleaseJob(res.Data.PrinterName, spoolerJobId);

                        // Call release endpoint on server
                        await _http.PostAsync($"print-jobs/{dbJobId}/release", null, ct);
                        _spoolerToDbJobMap.Remove(spoolerJobId);
                    }
                    else if (status == "DENIED" || status == "CANCELLED")
                    {
                        _logger.LogInformation("Job {JobId} status {Status}. Cancelling job in spooler...", spoolerJobId, status);
                        _spooler.CancelJob(res.Data.PrinterName, spoolerJobId);
                        _spoolerToDbJobMap.Remove(spoolerJobId);
                    }
                }
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "Failed to check status for job {DbJobId}", dbJobId);
            }
        }
    }

    private void TriggerUiPopup(Guid dbJobId, string printerName, string docName, int spoolerJobId)
    {
        try
        {
            var baseDir = AppContext.BaseDirectory;
            var directExe = Path.GetFullPath(Path.Combine(baseDir, "..", "..", "..", "..", "PrintGuard.UI", "bin", "Debug", "net8.0-windows", "PrintGuard.UI.exe"));
            var localExe = Path.Combine(baseDir, "PrintGuard.UI.exe");
            var projectDir = Path.GetFullPath(Path.Combine(baseDir, "..", "..", "..", "..", "PrintGuard.UI"));

            var apiUrl = _http.BaseAddress?.ToString() ?? "http://localhost:5000/api/v1/";
            var args = $"--job-id {dbJobId} --printer \"{printerName}\" --document \"{docName}\" --computer-id {_computerId} --spooler-id {spoolerJobId} --api-url \"{apiUrl}\"";
            _logger.LogInformation("Launching UI Popup with args: {Args}", args);

            if (File.Exists(directExe))
            {
                Process.Start(new ProcessStartInfo
                {
                    FileName = directExe,
                    Arguments = args,
                    UseShellExecute = true
                });
            }
            else if (File.Exists(localExe))
            {
                Process.Start(new ProcessStartInfo
                {
                    FileName = localExe,
                    Arguments = args,
                    UseShellExecute = true
                });
            }
            else
            {
                Process.Start(new ProcessStartInfo
                {
                    FileName = "dotnet",
                    Arguments = $"run --project \"{projectDir}\" -- {args}",
                    UseShellExecute = true
                });
            }
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Could not launch UI popup");
        }
    }
}
