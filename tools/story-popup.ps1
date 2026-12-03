<#
  A popup on Aleix's PC that stays until he closes it (PLAN S1 and S4: "Pick a look for the Story", "The Captain's
  level is ready"). A small window with the message, a button that opens a link, and Close.

  Why a scheduled task: passes run inside the Claude desktop app's package (MSIX), where a window or a file may land in
  the package's private world. A one-off task runs outside it, in Aleix's own session, as
  C:\Users\Aleix\Documents\CLAUDE\rl-maps\tools\install_shortcut.ps1 does. The task has no trigger (only /run starts
  it), no time limit (the window waits for him), and deletes itself when the window closes. This script waits only
  until the task says the window is up, then returns; the task's own word is the proof, never a check from inside.

  Usage: powershell -NoProfile -File tools/story-popup.ps1 -Title "<title>" -Text "<text>" [-Url <link>] [-Button <label>]
#>
param(
    [Parameter(Mandatory)] [string]$Title,
    [Parameter(Mandatory)] [string]$Text,
    [string]$Url = '',
    [string]$Button = 'Open',
    [switch]$Outside,
    [string]$ResultFile = '',
    [string]$TaskName = ''
)

if ($Outside) {
    [System.Diagnostics.Process]::GetCurrentProcess().PriorityClass = 'Normal'
    try {
        Add-Type -AssemblyName System.Windows.Forms, System.Drawing
        [System.Windows.Forms.Application]::EnableVisualStyles()
        $f = New-Object System.Windows.Forms.Form
        $f.Text = $Title; $f.StartPosition = 'CenterScreen'; $f.FormBorderStyle = 'FixedDialog'
        $f.MaximizeBox = $false; $f.MinimizeBox = $true; $f.ClientSize = New-Object System.Drawing.Size(460, 190)
        $f.Font = New-Object System.Drawing.Font('Segoe UI', 10)
        $h = New-Object System.Windows.Forms.Label
        $h.Text = $Title; $h.Font = New-Object System.Drawing.Font('Segoe UI Semibold', 14)
        $h.SetBounds(20, 16, 420, 32); $f.Controls.Add($h)
        $t = New-Object System.Windows.Forms.Label
        $t.Text = $Text; $t.SetBounds(20, 54, 420, 80); $f.Controls.Add($t)
        if ($Url) {
            $o = New-Object System.Windows.Forms.Button
            $o.Text = $Button; $o.SetBounds(236, 142, 100, 32)
            $o.Add_Click({ Start-Process $Url }); $f.Controls.Add($o); $f.AcceptButton = $o
        }
        $c = New-Object System.Windows.Forms.Button
        $c.Text = 'Close'; $c.SetBounds(344, 142, 96, 32); $c.Add_Click({ $f.Close() }); $f.Controls.Add($c)
        $f.Add_Shown({
            Set-Content -Path "$ResultFile.part" -Value 'shown' -Encoding utf8
            Move-Item -Force "$ResultFile.part" $ResultFile
        })
        [void]$f.ShowDialog()
    } catch {
        Set-Content -Path "$ResultFile.part" -Value "failed: $($_.Exception.Message)" -Encoding utf8
        Move-Item -Force "$ResultFile.part" $ResultFile
    } finally {
        if ($TaskName) { Unregister-ScheduledTask -TaskName $TaskName -Confirm:$false -ErrorAction SilentlyContinue }
        Remove-Item "$env:TEMP\$TaskName.ps1" -ErrorAction SilentlyContinue
    }
    return
}

$ErrorActionPreference = 'Continue'
$TaskName = 'ArenaPopup' + (Get-Date -Format 'yyyyMMddHHmmss')
$result = Join-Path $env:TEMP "$TaskName.result.txt"
$launcher = Join-Path $env:TEMP "$TaskName.ps1"
$q = { param($s) "'" + ($s -replace "'", "''") + "'" }
Set-Content -Path $launcher -Encoding utf8 -Value ("& " + (& $q $PSCommandPath) + " -Outside -Title " + (& $q $Title) + " -Text " + (& $q $Text) +
    " -Url " + (& $q $Url) + " -Button " + (& $q $Button) + " -ResultFile " + (& $q $result) + " -TaskName " + (& $q $TaskName))
$action = New-ScheduledTaskAction -Execute 'conhost.exe' -Argument "--headless powershell.exe -NoProfile -ExecutionPolicy Bypass -STA -File `"$launcher`""
$settings = New-ScheduledTaskSettingsSet -ExecutionTimeLimit ([TimeSpan]::Zero) -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries
Register-ScheduledTask -TaskName $TaskName -Action $action -Settings $settings -Force -ErrorAction Stop | Out-Null
& schtasks.exe /run /tn $TaskName | Out-Null
if ($LASTEXITCODE) { Unregister-ScheduledTask -TaskName $TaskName -Confirm:$false; throw "schtasks /run failed ($LASTEXITCODE)" }
$deadline = (Get-Date).AddSeconds(60)
while (-not (Test-Path $result) -and (Get-Date) -lt $deadline) { Start-Sleep -Milliseconds 500 }
if (-not (Test-Path $result)) { throw "the popup task did not report in 60 s (task $TaskName left registered)" }
$said = (Get-Content $result) -join ' '
Remove-Item $result -ErrorAction SilentlyContinue
"popup: $said (task $TaskName, deletes itself when closed)"
if ($said -ne 'shown') { exit 1 }
