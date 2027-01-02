# Persistent ultra-lightweight Windows GSMTC Spotify media worker
# Loads WinRT assemblies ONCE at startup and responds to newline commands:
#   QUERY         -> outputs one compact UTF-8 JSON line with current Spotify state
#   CTRL <action> -> executes play-pause | next | prev on the Spotify GSMTC session
#   EXIT          -> exits cleanly

$ErrorActionPreference = 'SilentlyContinue'
[Console]::InputEncoding = [System.Text.Encoding]::UTF8
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

$winRtReady = $false
$asTaskGeneric = $null

try {
    Add-Type -AssemblyName System.Runtime.WindowsRuntime
    $asTaskGeneric = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
        $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1'
    })[0]
    [Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager, Windows.Media.Control, ContentType=WindowsRuntime] | Out-Null
    [Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties, Windows.Media.Control, ContentType=WindowsRuntime] | Out-Null
    if ($null -ne $asTaskGeneric) {
        $winRtReady = $true
    }
} catch {
    $winRtReady = $false
}

function Invoke-WinRtAwait($WinRtTask, $ResultType) {
    if (-not $winRtReady -or $null -eq $WinRtTask) { return $null }
    try {
        $asTask = $asTaskGeneric.MakeGenericMethod($ResultType)
        $netTask = $asTask.Invoke($null, @($WinRtTask))
        $netTask.Wait(1500) | Out-Null
        return $netTask.Result
    } catch {
        return $null
    }
}

function Get-SpotifySession {
    if (-not $winRtReady) { return $null }
    try {
        $mgr = Invoke-WinRtAwait ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager]::RequestAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager])
        if ($null -eq $mgr) { return $null }
        return ($mgr.GetSessions() | Where-Object { $_.SourceAppUserModelId -match 'Spotify' } | Select-Object -First 1)
    } catch {
        return $null
    }
}

function Query-SpotifyMedia {
    $res = [ordered]@{
        title = ''
        artist = ''
        album = ''
        source = ''
        playing = $false
        position = 0
        duration = 0
        artworkUrl = ''
    }
    try {
        $sess = Get-SpotifySession
        if ($sess) {
            $props = Invoke-WinRtAwait ($sess.TryGetMediaPropertiesAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties])
            $pb = $sess.GetPlaybackInfo()
            $tl = $sess.GetTimelineProperties()
            if ($props -and ($props.Title -or $props.Artist)) {
                $res.title = [string]$props.Title
                $res.artist = [string]$props.Artist
                $res.album = [string]$props.AlbumTitle
                $res.source = 'Spotify'
                $res.playing = ($pb -and $pb.PlaybackStatus.ToString() -eq 'Playing')
                if ($tl) {
                    $posSec = [math]::Max(0, [int][math]::Floor($tl.Position.TotalSeconds))
                    $durSec = [math]::Max(0, [int][math]::Floor($tl.EndTime.TotalSeconds))
                    if ($durSec -gt 0 -and $durSec -lt 86400) {
                        $res.position = [math]::Min($posSec, $durSec)
                        $res.duration = $durSec
                    }
                }
            }
        }
    } catch {}

    if (-not $res.title) {
        try {
            $sp = Get-Process -Name 'Spotify' | Where-Object { $_.MainWindowTitle -ne '' } | Select-Object -First 1
            if ($sp) {
                $t = $sp.MainWindowTitle.Trim()
                if ($t -match ' - ' -and $t -notmatch '^Spotify') {
                    $parts = $t -split ' - ', 2
                    $res.artist = $parts[0].Trim()
                    $res.title = $parts[1].Trim()
                    $res.source = 'Spotify'
                    $res.playing = $true
                } else {
                    $playIcon = [char]0x25B6
                    $res.title = 'Spotify en pause'
                    $res.artist = "Clique sur $playIcon pour reprendre"
                    $res.source = 'Spotify'
                    $res.playing = $false
                }
            }
        } catch {}
    }

    return ($res | ConvertTo-Json -Compress)
}

function Invoke-SpotifyControl($action) {
    $ok = $false
    try {
        $sess = Get-SpotifySession
        if ($sess) {
            if ($action -eq 'play-pause') {
                Invoke-WinRtAwait ($sess.TryTogglePlayPauseAsync()) ([bool]) | Out-Null
                $ok = $true
            } elseif ($action -eq 'next') {
                Invoke-WinRtAwait ($sess.TrySkipNextAsync()) ([bool]) | Out-Null
                $ok = $true
            } elseif ($action -eq 'prev') {
                Invoke-WinRtAwait ($sess.TrySkipPreviousAsync()) ([bool]) | Out-Null
                $ok = $true
            }
        }
    } catch {}
    return (@{ ok = $ok } | ConvertTo-Json -Compress)
}

[Console]::Out.WriteLine('READY')
[Console]::Out.Flush()

while ($true) {
    $line = [Console]::In.ReadLine()
    if ($null -eq $line -or $line -eq 'EXIT') {
        break
    }
    $cmd = $line.Trim()
    if ($cmd -eq 'QUERY') {
        [Console]::Out.WriteLine((Query-SpotifyMedia))
        [Console]::Out.Flush()
    } elseif ($cmd.StartsWith('CTRL ')) {
        $act = $cmd.Substring(5).Trim()
        [Console]::Out.WriteLine((Invoke-SpotifyControl $act))
        [Console]::Out.Flush()
    }
}
