# Persistent ultra-lightweight Win32/DWM desktop helper for Electron on Windows
# - Anchors every locked widget & sticker to Windows' global desktop host (Progman via GWLP_HWNDPARENT)
#   and sets WS_EX_TOOLWINDOW | WS_EX_NOACTIVATE (~WS_EX_APPWINDOW) BEFORE ShowWindow so every widget & sticker:
#     1) Is 100% synchronized & identical across ALL Windows 11 Virtual Desktops (existing & newly created)
#     2) Sits strictly ABOVE Progman / Lively Wallpaper and strictly BELOW all normal app windows
#     3) Survives Win+D (Show Desktop), Win+Tab, and Virtual Desktop switches without disappearing
#     4) Never appears in the Dock, Taskbar, or Alt+Tab
# - Event-driven Virtual Desktop switch watcher using kernel RegNotifyChangeKeyValue (0% CPU, zero polling, zero cursor flicker)
# - Explicitly disables Windows 11 DWM border lines & DWM frame rounding (DWMWA_BORDER_COLOR = NONE)

Add-Type @"
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Threading;

public class DesktopPinApi {
    [DllImport("user32.dll", CharSet = CharSet.Auto)]
    public static extern IntPtr FindWindow(string lpClassName, string lpWindowName);

    [DllImport("user32.dll", CharSet = CharSet.Auto)]
    public static extern IntPtr FindWindowEx(IntPtr hwndParent, IntPtr hwndChildAfter, string lpszClass, string lpszWindow);

    [DllImport("user32.dll", SetLastError = true)]
    public static extern bool SetWindowPos(IntPtr hWnd, IntPtr hWndInsertAfter, int X, int Y, int cx, int cy, uint uFlags);

    [DllImport("user32.dll")]
    public static extern bool IsWindow(IntPtr hWnd);

    [DllImport("user32.dll")]
    public static extern bool IsWindowVisible(IntPtr hWnd);

    [DllImport("user32.dll")]
    public static extern bool IsIconic(IntPtr hWnd);

    [DllImport("user32.dll")]
    public static extern bool ShowWindow(IntPtr hWnd, int nCmdShow);

    [DllImport("user32.dll", EntryPoint = "GetWindowLongPtrW", SetLastError = true)]
    public static extern IntPtr GetWindowLongPtr(IntPtr hWnd, int nIndex);

    [DllImport("user32.dll", EntryPoint = "SetWindowLongPtrW", SetLastError = true)]
    public static extern IntPtr SetWindowLongPtr(IntPtr hWnd, int nIndex, IntPtr dwNewLong);

    [DllImport("user32.dll")]
    public static extern IntPtr GetWindow(IntPtr hWnd, uint uCmd);

    [DllImport("dwmapi.dll")]
    public static extern int DwmSetWindowAttribute(IntPtr hwnd, uint dwAttribute, ref uint pvAttribute, int cbAttribute);

    [DllImport("advapi32.dll", CharSet = CharSet.Unicode)]
    public static extern int RegOpenKeyEx(IntPtr hKey, string lpSubKey, uint ulOptions, int samDesired, out IntPtr phkResult);

    [DllImport("advapi32.dll")]
    public static extern int RegNotifyChangeKeyValue(IntPtr hKey, bool bWatchSubtree, uint dwNotifyFilter, IntPtr hEvent, bool fAsynchronous);

    [DllImport("advapi32.dll")]
    public static extern int RegCloseKey(IntPtr hKey);

    public static readonly IntPtr HWND_TOPMOST   = new IntPtr(-1);
    public static readonly IntPtr HWND_NOTOPMOST = new IntPtr(-2);
    public static readonly IntPtr HWND_BOTTOM    = new IntPtr(1);
    public static readonly IntPtr HKEY_CURRENT_USER = new IntPtr(unchecked((int)0x80000001));

    public const int GWLP_HWNDPARENT  = -8;
    public const int GWL_EXSTYLE      = -20;
    public const uint GW_OWNER        = 4;

    public const long WS_EX_TOOLWINDOW = 0x00000080L;
    public const long WS_EX_APPWINDOW  = 0x00040000L;
    public const long WS_EX_NOACTIVATE = 0x08000000L;

    public const uint SWP_NOSIZE       = 0x0001;
    public const uint SWP_NOMOVE       = 0x0002;
    public const uint SWP_NOZORDER     = 0x0004;
    public const uint SWP_NOACTIVATE   = 0x0010;
    public const uint SWP_FRAMECHANGED = 0x0020;
    public const uint SWP_SHOWWINDOW   = 0x0040;

    public const uint DWMWA_WINDOW_CORNER_PREFERENCE = 33;
    public const uint DWMWA_BORDER_COLOR             = 34;
    public const uint DWMWCP_DONOTROUND              = 1;
    public const uint DWMWA_COLOR_NONE               = 0xFFFFFFFE;

    private static readonly object SyncLock = new object();
    private static readonly HashSet<long> TrackedHwnds = new HashSet<long>();
    private static volatile bool IsFloatingMode = false;
    private static volatile bool StopWatcher = false;
    private static Thread WatcherThread = null;

    // Locate the live Windows Desktop host window (Progman or WorkerW owning SHELLDLL_DefView)
    public static IntPtr GetDesktopHostHwnd() {
        IntPtr progman = FindWindow("Progman", "Program Manager");
        if (progman != IntPtr.Zero && IsWindow(progman)) {
            if (FindWindowEx(progman, IntPtr.Zero, "SHELLDLL_DefView", null) != IntPtr.Zero) {
                return progman;
            }
        }
        // Fallback: find the WorkerW that hosts SHELLDLL_DefView
        IntPtr worker = IntPtr.Zero;
        while ((worker = FindWindowEx(IntPtr.Zero, worker, "WorkerW", null)) != IntPtr.Zero) {
            if (FindWindowEx(worker, IntPtr.Zero, "SHELLDLL_DefView", null) != IntPtr.Zero) {
                return worker;
            }
        }
        return progman;
    }

    public static void DisableDwmBorder(IntPtr hwnd) {
        try {
            uint noBorder = DWMWA_COLOR_NONE;
            DwmSetWindowAttribute(hwnd, DWMWA_BORDER_COLOR, ref noBorder, sizeof(uint));
            uint noRound = DWMWCP_DONOTROUND;
            DwmSetWindowAttribute(hwnd, DWMWA_WINDOW_CORNER_PREFERENCE, ref noRound, sizeof(uint));
        } catch {}
    }

    private static bool EnsureToolStyle(IntPtr hwnd, bool allowHideReshow) {
        long ex = GetWindowLongPtr(hwnd, GWL_EXSTYLE).ToInt64();
        bool hadTool = (ex & WS_EX_TOOLWINDOW) != 0;
        long nextEx = (ex | WS_EX_TOOLWINDOW | WS_EX_NOACTIVATE) & (~WS_EX_APPWINDOW);
        if (nextEx != ex) {
            if (allowHideReshow && IsWindowVisible(hwnd) && !hadTool) {
                ShowWindow(hwnd, 0); // SW_HIDE
                SetWindowLongPtr(hwnd, GWL_EXSTYLE, new IntPtr(nextEx));
                ShowWindow(hwnd, 4); // SW_SHOWNOACTIVATE
                return true;
            }
            SetWindowLongPtr(hwnd, GWL_EXSTYLE, new IntPtr(nextEx));
            return true;
        }
        return false;
    }

    // Call BEFORE ShowWindow so Windows 11 registers the window as global across ALL virtual desktops
    // and anchored to Progman from its very first frame!
    public static void PrepHidden(long rawHandle) {
        IntPtr hwnd = new IntPtr(rawHandle);
        if (hwnd == IntPtr.Zero || !IsWindow(hwnd)) return;
        lock (SyncLock) { TrackedHwnds.Add(rawHandle); }
        DisableDwmBorder(hwnd);
        EnsureToolStyle(hwnd, false);
        if (!IsFloatingMode) {
            IntPtr desktopHost = GetDesktopHostHwnd();
            if (desktopHost != IntPtr.Zero && GetWindow(hwnd, GW_OWNER) != desktopHost) {
                SetWindowLongPtr(hwnd, GWLP_HWNDPARENT, desktopHost);
            }
        }
    }

    // Anchor strictly to the desktop layer (above Progman/Lively, below all apps, identical on every Virtual Desktop)
    public static void PinToDesktop(long rawHandle) {
        IntPtr hwnd = new IntPtr(rawHandle);
        if (hwnd == IntPtr.Zero || !IsWindow(hwnd)) return;
        lock (SyncLock) {
            TrackedHwnds.Add(rawHandle);
            IsFloatingMode = false;
        }
        DisableDwmBorder(hwnd);
        bool styleChanged = EnsureToolStyle(hwnd, true);
        if (IsIconic(hwnd)) {
            ShowWindow(hwnd, 4); // SW_SHOWNOACTIVATE
        }
        if (!IsWindowVisible(hwnd)) return;
        IntPtr desktopHost = GetDesktopHostHwnd();
        if (desktopHost != IntPtr.Zero && GetWindow(hwnd, GW_OWNER) != desktopHost) {
            SetWindowLongPtr(hwnd, GWLP_HWNDPARENT, desktopHost);
            styleChanged = true;
        }
        uint flags = SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE;
        if (styleChanged) flags |= SWP_FRAMECHANGED;
        SetWindowPos(hwnd, HWND_NOTOPMOST, 0, 0, 0, 0, flags);
        // Because owner == Progman, HWND_BOTTOM keeps it immediately ABOVE Progman and strictly BELOW all normal apps!
        SetWindowPos(hwnd, HWND_BOTTOM, 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE);
    }

    // Temporarily detach from Progman for Edit Mode / Alt+W Peek Mode while keeping WS_EX_TOOLWINDOW across all desktops
    public static void FloatAboveApps(long rawHandle) {
        IntPtr hwnd = new IntPtr(rawHandle);
        if (hwnd == IntPtr.Zero || !IsWindow(hwnd)) return;
        lock (SyncLock) {
            TrackedHwnds.Add(rawHandle);
            IsFloatingMode = true;
        }
        DisableDwmBorder(hwnd);
        EnsureToolStyle(hwnd, false);
        if (GetWindow(hwnd, GW_OWNER) != IntPtr.Zero) {
            SetWindowLongPtr(hwnd, GWLP_HWNDPARENT, IntPtr.Zero);
        }
        if (IsIconic(hwnd) || !IsWindowVisible(hwnd)) {
            ShowWindow(hwnd, 4);
        }
        SetWindowPos(hwnd, HWND_TOPMOST, 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE | SWP_FRAMECHANGED | SWP_SHOWWINDOW);
    }

    public static void SendToBottom(long rawHandle) {
        IntPtr hwnd = new IntPtr(rawHandle);
        if (hwnd == IntPtr.Zero || !IsWindow(hwnd)) return;
        DisableDwmBorder(hwnd);
        if (!IsFloatingMode) {
            IntPtr desktopHost = GetDesktopHostHwnd();
            if (desktopHost != IntPtr.Zero && GetWindow(hwnd, GW_OWNER) != desktopHost) {
                SetWindowLongPtr(hwnd, GWLP_HWNDPARENT, desktopHost);
            }
            SetWindowPos(hwnd, HWND_NOTOPMOST, 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE);
            SetWindowPos(hwnd, HWND_BOTTOM, 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE);
        }
    }

    public static void ReplaceTracked(long[] handles, bool floating) {
        lock (SyncLock) {
            TrackedHwnds.Clear();
            foreach (long h in handles) {
                if (h != 0 && IsWindow(new IntPtr(h))) TrackedHwnds.Add(h);
            }
            IsFloatingMode = floating;
        }
        ResyncAll();
    }

    public static void ResyncAll() {
        long[] snapshot;
        bool floating;
        lock (SyncLock) {
            List<long> alive = new List<long>();
            foreach (long h in TrackedHwnds) {
                if (IsWindow(new IntPtr(h))) alive.Add(h);
            }
            TrackedHwnds.Clear();
            foreach (long h in alive) TrackedHwnds.Add(h);
            snapshot = alive.ToArray();
            floating = IsFloatingMode;
        }
        foreach (long h in snapshot) {
            if (floating) FloatAboveApps(h);
            else PinToDesktop(h);
        }
    }

    // Event-driven Virtual Desktop switch watcher (0% CPU when idle, zero polling!)
    public static void StartVirtualDesktopWatcher() {
        if (WatcherThread != null) return;
        WatcherThread = new Thread(() => {
            while (!StopWatcher) {
                IntPtr hKey = IntPtr.Zero;
                // KEY_NOTIFY = 0x0010
                int rc = RegOpenKeyEx(HKEY_CURRENT_USER, @"Software\Microsoft\Windows\CurrentVersion\Explorer\VirtualDesktops", 0, 0x0010, out hKey);
                if (rc != 0 || hKey == IntPtr.Zero) {
                    Thread.Sleep(2000);
                    continue;
                }
                try {
                    while (!StopWatcher) {
                        // REG_NOTIFY_CHANGE_LAST_SET (0x04) | REG_NOTIFY_CHANGE_NAME (0x01)
                        int wr = RegNotifyChangeKeyValue(hKey, true, 0x05, IntPtr.Zero, false);
                        if (wr != 0 || StopWatcher) break;
                        // Give Windows 11 virtual desktop transition a brief moment to settle, then re-sync all tracked surfaces
                        Thread.Sleep(90);
                        ResyncAll();
                        Thread.Sleep(220);
                        ResyncAll();
                    }
                } catch {}
                finally {
                    RegCloseKey(hKey);
                }
            }
        });
        WatcherThread.IsBackground = true;
        WatcherThread.Start();
    }

    public static void Stop() {
        StopWatcher = true;
    }
}
"@

[DesktopPinApi]::StartVirtualDesktopWatcher()

[Console]::Out.WriteLine('READY')
[Console]::Out.Flush()

while ($true) {
    $line = [Console]::In.ReadLine()
    if ($null -eq $line -or $line -eq 'exit') {
        [DesktopPinApi]::Stop()
        break
    }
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
    } elseif ($line.StartsWith('float ')) {
        $ids = $line.Substring(6).Split(',', [System.StringSplitOptions]::RemoveEmptyEntries)
        foreach ($id in $ids) {
            $parsed = 0L
            if ([long]::TryParse($id.Trim(), [ref]$parsed)) {
                [DesktopPinApi]::FloatAboveApps($parsed)
            }
        }
    } elseif ($line.StartsWith('sync-locked ')) {
        $raw = $line.Substring(12).Split(',', [System.StringSplitOptions]::RemoveEmptyEntries)
        $list = New-Object System.Collections.Generic.List[long]
        foreach ($id in $raw) {
            $parsed = 0L
            if ([long]::TryParse($id.Trim(), [ref]$parsed)) { $list.Add($parsed) }
        }
        [DesktopPinApi]::ReplaceTracked($list.ToArray(), $false)
    } elseif ($line.StartsWith('sync-floating ')) {
        $raw = $line.Substring(14).Split(',', [System.StringSplitOptions]::RemoveEmptyEntries)
        $list = New-Object System.Collections.Generic.List[long]
        foreach ($id in $raw) {
            $parsed = 0L
            if ([long]::TryParse($id.Trim(), [ref]$parsed)) { $list.Add($parsed) }
        }
        [DesktopPinApi]::ReplaceTracked($list.ToArray(), $true)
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
