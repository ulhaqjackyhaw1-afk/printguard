using System.IO;
using System.Text.Json;
using System.Windows;

namespace PrintGuard.UI;

public partial class App : System.Windows.Application
{
    private const string DefaultApiUrl = "http://localhost:5000/api/v1/";

    public App()
    {
        DispatcherUnhandledException += (s, args) =>
        {
            MessageBox.Show(args.Exception.ToString(), "PrintGuard Error", MessageBoxButton.OK, MessageBoxImage.Error);
            args.Handled = true;
        };
    }

    private void Application_Startup(object sender, StartupEventArgs e)
    {
        try
        {
            string jobId = string.Empty;
            string printer = "PRN-LAN-01-FINANCE";
            string doc = "Document.pdf";
            long computerId = 0;
            int spoolerId = 101;
            string? apiUrlArg = null;

            for (int i = 0; i < e.Args.Length; i++)
            {
                if (e.Args[i] == "--job-id" && i + 1 < e.Args.Length) jobId = e.Args[i + 1];
                if (e.Args[i] == "--printer" && i + 1 < e.Args.Length) printer = e.Args[i + 1];
                if (e.Args[i] == "--document" && i + 1 < e.Args.Length) doc = e.Args[i + 1];
                if (e.Args[i] == "--computer-id" && i + 1 < e.Args.Length && long.TryParse(e.Args[i + 1], out var cid)) computerId = cid;
                if (e.Args[i] == "--spooler-id" && i + 1 < e.Args.Length && int.TryParse(e.Args[i + 1], out var sid)) spoolerId = sid;
                if (e.Args[i] == "--api-url" && i + 1 < e.Args.Length) apiUrlArg = e.Args[i + 1];
            }

            var apiBaseUrl = !string.IsNullOrWhiteSpace(apiUrlArg) ? apiUrlArg : LoadApiUrlFromConfig();
            var mainWindow = new MainWindow(jobId, printer, doc, computerId, spoolerId, apiBaseUrl);
            MainWindow = mainWindow;
            mainWindow.Show();
        }
        catch (Exception ex)
        {
            MessageBox.Show(ex.ToString(), "Startup Error", MessageBoxButton.OK, MessageBoxImage.Error);
        }
    }

    private static string LoadApiUrlFromConfig()
    {
        try
        {
            var configPath = Path.Combine(AppContext.BaseDirectory, "appsettings.json");
            if (File.Exists(configPath))
            {
                using var doc = JsonDocument.Parse(File.ReadAllText(configPath));
                if (doc.RootElement.TryGetProperty("PrintGuard", out var pg) &&
                    pg.TryGetProperty("ApiBaseUrl", out var urlProp) &&
                    urlProp.ValueKind == JsonValueKind.String)
                {
                    var url = urlProp.GetString();
                    if (!string.IsNullOrWhiteSpace(url))
                        return url;
                }
            }
        }
        catch
        {
            // Fall back to default URL if config cannot be read
        }

        return DefaultApiUrl;
    }
}
