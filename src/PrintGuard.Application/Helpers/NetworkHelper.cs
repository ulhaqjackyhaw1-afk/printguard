using System.Net;
using System.Net.NetworkInformation;
using System.Net.Sockets;

namespace PrintGuard.Application.Helpers;

/// <summary>
/// Provides network utility methods for detecting the active local IPv4 address.
/// </summary>
public static class NetworkHelper
{
    /// <summary>
    /// Returns the active non-loopback IPv4 address on the local network,
    /// preferring interfaces with a default gateway, or "127.0.0.1" if none is found.
    /// </summary>
    public static string GetLocalNetworkIpAddress()
    {
        try
        {
            var interfaces = NetworkInterface.GetAllNetworkInterfaces()
                .Where(ni =>
                    ni.OperationalStatus == OperationalStatus.Up &&
                    ni.NetworkInterfaceType != NetworkInterfaceType.Loopback &&
                    ni.NetworkInterfaceType != NetworkInterfaceType.Tunnel)
                .OrderByDescending(ni => ni.GetIPProperties().GatewayAddresses.Any(g => g.Address.AddressFamily == AddressFamily.InterNetwork));

            foreach (var ni in interfaces)
            {
                var ipProps = ni.GetIPProperties();
                foreach (var unicast in ipProps.UnicastAddresses)
                {
                    if (unicast.Address.AddressFamily != AddressFamily.InterNetwork)
                        continue;

                    var ip = unicast.Address.ToString();
                    // Skip APIPA (169.254.x.x) and loopback addresses
                    if (!ip.StartsWith("169.254.") && !IPAddress.IsLoopback(unicast.Address))
                        return ip;
                }
            }

            var hostEntry = Dns.GetHostEntry(Dns.GetHostName());
            var fallbackIp = hostEntry.AddressList
                .FirstOrDefault(a => a.AddressFamily == AddressFamily.InterNetwork && !IPAddress.IsLoopback(a));

            if (fallbackIp != null)
                return fallbackIp.ToString();
        }
        catch
        {
            // Fall back to loopback if network inspection fails
        }

        return "127.0.0.1";
    }
}
