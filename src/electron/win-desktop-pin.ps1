# Persistent ultra-lightweight Win32/DWM desktop helper for Electron on Windows
# - Sets WS_EX_TOOLWINDOW & strips WS_EX_APPWINDOW BEFORE ShowWindow so every widget & sticker
#   is pinned globally to ALL Windows 11 Virtual Desktops and hidden from Dock/Taskbar/Alt+Tab
# - Explicitly disables Windows 11 DWM border lines & DWM frame rounding (DWMWA_BORDER_COLOR = NONE)
# - Event-driven only (zero polling -> zero cursor flicker)
Add-Type @"
using System;
using System.Runtime.InteropServices;

public class DesktopPinApi {
    [DllImport("user32.dll", SetLastError = true)]
    public static extern bool SetWindowPos(IntPtr hWnd, IntPtr hWndInsertAfter, int X, int Y, int cx, int cy, uint uFlags);

    [DllImport("user32.dll")]
    public static extern bool IsWindow(IntPtr hWnd);

    [DllImport("user32.dll")]
    public static extern bool IsWindowVisible(IntPtr hWnd);

    [DllImport("user32.dll")]
    public static extern bool ShowWindow(IntPtr hWnd, int nCmdShow);

    [DllImport("user32.dll", SetLastError = true)]
    public static extern int GetWindowLong(IntPtr hWnd, int nIndex);

    [DllImport("user32.dll", SetLastError = true)]
    public static extern int SetWindowLong(IntPtr hWnd, int nIndex, int dwNewLong);

    [DllImport("dwmapi.dll")]
    public static extern int DwmSetWindowAttribute(IntPtr hwnd, uint dwAttribute, ref uint pvAttribute, int cbAttribute);

    public static readonly IntPtr HWND_NOTOPMOST = new IntPtr(-2);
    public static readonly IntPtr HWND_BOTTOM    = new IntPtr(1);
    public const int GWL_EXSTYLE      = -20;
    public const int WS_EX_TOOLWINDOW = 0x00000080;
    public const int WS_EX_APPWINDOW  = 0x00040000;
    public const int WS_EX_NOACTIVATE = 0x08000000;

    public const uint SWP_NOSIZE       = 0x0001;
    public const uint SWP_NOMOVE       = 0x0002;
    public const uint SWP_NOACTIVATE   = 0x0010;
    public const uint SWP_FRAMECHANGED = 0x0020;

    public const uint DWMWA_WINDOW_CORNER_PREFERENCE = 33;
    public const uint DWMWA_BORDER_COLOR             = 34;
    public const uint DWMWCP_DONOTROUND              = 1;
    public const uint DWMWA_COLOR_NONE               = 0xFFFFFFFE;

    public static void DisableDwmBorder(IntPtr hwnd) {
        try {
            uint noBorder = DWMWA_COLOR_NONE;
            DwmSetWindowAttribute(hwnd, DWMWA_BORDER_COLOR, ref noBorder, sizeof(uint));
            uint noRound = DWMWCP_DONOTROUND;
            DwmSetWindowAttribute(hwnd, DWMWA_WINDOW_CORNER_PREFERENCE, ref noRound, sizeof(uint));
        } catch {}
    }

    // Call BEFORE ShowWindow so Windows 11 VirtualDesktopManager registers the window as global across ALL virtual desktops!
    public static void PrepHidden(long rawHandle) {
        IntPtr hwnd = new IntPtr(rawHandle);
        if (hwnd == IntPtr.Zero || !IsWindow(hwnd)) return;
        DisableDwmBorder(hwnd);
        int ex = GetWindowLong(hwnd, GWL_EXSTYLE);
        int nextEx = (ex | WS_EX_TOOLWINDOW | WS_EX_NOACTIVATE) & (~WS_EX_APPWINDOW);
        if (nextEx != ex) {
            SetWindowLong(hwnd, GWL_EXSTYLE, nextEx);
        }
    }

    public static void PinToDesktop(long rawHandle) {
        IntPtr hwnd = new IntPtr(rawHandle);
        if (hwnd == IntPtr.Zero || !IsWindow(hwnd)) return;
        DisableDwmBorder(hwnd);
        int ex = GetWindowLong(hwnd, GWL_EXSTYLE);
        bool hadTool = (ex & WS_EX_TOOLWINDOW) != 0;
        int nextEx = (ex | WS_EX_TOOLWINDOW) & (~WS_EX_APPWINDOW);
        uint flags = SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE;
        if (nextEx != ex) {
            // If window was already shown without WS_EX_TOOLWINDOW, hide -> set style -> re-show
            // so Windows 11 pins it to ALL virtual desktops instead of trapping it on one!
            if (IsWindowVisible(hwnd) && !hadTool) {
                ShowWindow(hwnd, 0); // SW_HIDE
                SetWindowLong(hwnd, GWL_EXSTYLE, nextEx);
                ShowWindow(hwnd, 4); // SW_SHOWNOACTIVATE
            } else {
                SetWindowLong(hwnd, GWL_EXSTYLE, nextEx);
                flags |= SWP_FRAMECHANGED;
            }
        }
        SetWindowPos(hwnd, HWND_NOTOPMOST, 0, 0, 0, 0, flags);
        SetWindowPos(hwnd, HWND_BOTTOM,    0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE);
    }

    public static void SendToBottom(long rawHandle) {
        IntPtr hwnd = new IntPtr(rawHandle);
        if (hwnd == IntPtr.Zero || !IsWindow(hwnd)) return;
        DisableDwmBorder(hwnd);
        SetWindowPos(hwnd, HWND_NOTOPMOST, 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE);
        SetWindowPos(hwnd, HWND_BOTTOM,    0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE);
    }
}
"@

[Console]::Out.WriteLine('READY')
[Console]::Out.Flush()

while ($true) {
    $line = [Console]::In.ReadLine()
    if ($null -eq $line -or $line -eq 'exit') { break }
    if ($line.StartsWith('prep ')) {
        $ids = $line.Substring(5).Split(',', [System.StringSplitOptions]::RemoveEmptyEntries)
        foreach ($id in $ids) {
            $parsed = 0L
            if ([long]::TryParse($id.Trim(), [ref]$parsed)) {
                [DesktopPinApi]::PrepHidden($parsed)
            }
        }
    } elseif ($line.StartsWith('pin ')) {
        $ids = $line.Substring(4).Split(',', [System.StringSplitOptions]::RemoveEmptyEntries)
        foreach ($id in $ids) {
            $parsed = 0L
            if ([long]::TryParse($id.Trim(), [ref]$parsed)) {
                [DesktopPinApi]::PinToDesktop($parsed)
            }
        }
    } elseif ($line.StartsWith('bottom ')) {
        $ids = $line.Substring(7).Split(',', [System.StringSplitOptions]::RemoveEmptyEntries)
        foreach ($id in $ids) {
            $parsed = 0L
            if ([long]::TryParse($id.Trim(), [ref]$parsed)) {
                [DesktopPinApi]::SendToBottom($parsed)
            }
        }
    }
}
