$ErrorActionPreference = 'Stop'
$taskServerPath = Join-Path $PSScriptRoot 'server.mjs'
$taskFound = $false
foreach ($taskRel in @('logs\server.pid', 'logs\desktop-server.pid')) {
    $taskPidFile = Join-Path $PSScriptRoot $taskRel
    if (-not (Test-Path -LiteralPath $taskPidFile)) { continue }
    $taskFound = $true
    $taskRaw = Get-Content -LiteralPath $taskPidFile -Raw -ErrorAction SilentlyContinue
    $taskServerPid = 0
    if ([int]::TryParse(($taskRaw -as [string]).Trim(), [ref]$taskServerPid)) {
        $taskProcess = Get-CimInstance Win32_Process -Filter "ProcessId = $taskServerPid" -ErrorAction SilentlyContinue
        if ($taskProcess) {
            if ($taskProcess.Name -ine 'node.exe' -or -not $taskProcess.CommandLine -or $taskProcess.CommandLine.IndexOf($taskServerPath, [StringComparison]::OrdinalIgnoreCase) -lt 0) {
                throw "The recorded PID in $taskRel belongs to a different process. No process was stopped."
            }
            $null = & taskkill.exe /PID $taskServerPid /T /F 2>$null
            if ($LASTEXITCODE -ne 0) { Stop-Process -Id $taskServerPid -ErrorAction SilentlyContinue }
            Write-Host "The Hex Civilizations server ($taskRel) has stopped."
        } else { Write-Host "The game server ($taskRel) is already stopped." }
    }
    Remove-Item -LiteralPath $taskPidFile -ErrorAction SilentlyContinue
}
if (-not $taskFound) { Write-Host 'No launcher-owned game server was found.' }
