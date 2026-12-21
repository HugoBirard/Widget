# Persistent ultra-lightweight Win32 Z-order helper for Electron on Windows
# Reads simple lines from stdin:
#   bottom <hwnd1>,<hwnd2>,...
#   exit
Add-Type @"
using System;
using System.Runtime.InteropServices;

public class DesktopPinApi {
    [DllImport("user32.dll", SetLastError = true)]
    public static extern bool SetWindowPos(IntPtr hWnd, IntPtr hWndInsertAfter, int X, int Y, int cx, int cy, uint uFlags);

    [DllImport("user32.dll")]
    public static extern bool IsWindow(IntPtr hWnd);

    public static readonly IntPtr HWND_BOTTOM = new IntPtr(1);
    public const uint SWP_NOSIZE     = 0x0001;
    public const uint SWP_NOMOVE     = 0x0002;
    public const uint SWP_NOACTIVATE = 0x0010;
    public const uint SWP_NOOWNERZORDER = 0x0200;

    public static void SendToBottom(long rawHandle) {
        IntPtr hwnd = new IntPtr(rawHandle);
        if (hwnd != IntPtr.Zero && IsWindow(hwnd)) {
            SetWindowPos(hwnd, HWND_BOTTOM, 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE);
        }
    }
}
"@

while ($true) {
    $line = [Console]::In.ReadLine()
    if ($null -eq $line -or $line -eq 'exit') { break }
    if ($line.StartsWith('bottom ')) {
        $ids = $line.Substring(7).Split(',', [System.StringSplitOptions]::RemoveEmptyEntries)
        foreach ($id in $ids) {
            $parsed = 0L
            if ([long]::TryParse($id.Trim(), [ref]$parsed)) {
                [DesktopPinApi]::SendToBottom($parsed)
            }
        }
    }
}
