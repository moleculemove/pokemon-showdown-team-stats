<#
.SYNOPSIS
    临时放行一个本机端口给局域网，脚本退出时自动撤销防火墙规则。

.DESCRIPTION
    Windows 防火墙的入站默认动作是「阻止」，所以手机、平板连 http://<本机IP>:<端口> 会被直接拒掉。
    这个脚本加一条入站规则，默认只对局域网（LocalSubnet）生效、公网仍然拦截，
    然后在退出时删掉它：
      · 按 Enter      -> finally 里删除
      · Ctrl+C        -> finally 里删除
      · exit / 关会话 -> PowerShell.Exiting 事件里删除
    如果进程被任务管理器强杀（这三条都来不及跑），规则会残留；
    下次运行这个脚本会先把同名残留规则清掉，所以直接再跑一次就能恢复干净状态。

.PARAMETER Port
    要放行的 TCP 端口，默认 5173（vite dev）。

.PARAMETER AllowAnyRemote
    不限来源地址（默认只放行 LocalSubnet）。手机走 ZeroTier 之类的虚拟网段时才需要。

.EXAMPLE
    pwsh -File scripts/temp-open-port.ps1

.EXAMPLE
    pwsh -File scripts/temp-open-port.ps1 -Port 5180 -AllowAnyRemote
#>

[CmdletBinding()]
param(
    [int]$Port = 5173,
    [switch]$AllowAnyRemote
)

$ErrorActionPreference = 'Stop'
$ruleName = "tmp-lan-port-$Port"

function Remove-TempRule {
    Get-NetFirewallRule -DisplayName $ruleName -ErrorAction SilentlyContinue |
        Remove-NetFirewallRule -ErrorAction SilentlyContinue
}

# ---------- 1. 需要管理员：没有就自己提权重开 ----------
$principal = New-Object Security.Principal.WindowsPrincipal([Security.Principal.WindowsIdentity]::GetCurrent())
if (-not $principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
    Write-Host '需要管理员权限，正在弹出 UAC 重新启动……' -ForegroundColor Yellow
    $exe = (Get-Process -Id $PID).Path
    $argList = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', ('"{0}"' -f $PSCommandPath), '-Port', $Port)
    if ($AllowAnyRemote) { $argList += '-AllowAnyRemote' }
    Start-Process -FilePath $exe -Verb RunAs -ArgumentList $argList
    return
}

# ---------- 2. 清掉上次可能残留的规则 ----------
Remove-TempRule

# ---------- 3. 建规则 ----------
$remote = 'Any'
if (-not $AllowAnyRemote) { $remote = 'LocalSubnet' }

New-NetFirewallRule -DisplayName $ruleName `
    -Direction Inbound -Action Allow `
    -Protocol TCP -LocalPort $Port `
    -Profile Any -RemoteAddress $remote `
    -Description "Temporary inbound allow for TCP $Port (removed when the script exits)." | Out-Null

# ---------- 4. 退出时兜底清理（finally 之外再加一层） ----------
Register-EngineEvent -SourceIdentifier PowerShell.Exiting -SupportEvent -MessageData $ruleName -Action {
    Get-NetFirewallRule -DisplayName $event.MessageData -ErrorAction SilentlyContinue |
        Remove-NetFirewallRule -ErrorAction SilentlyContinue
} | Out-Null

try {
    # ---------- 5. 提示可用地址 ----------
    if (-not (Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue)) {
        Write-Host ("提醒：本机 {0} 端口现在没有程序在监听，vite 起了吗？" -f $Port) -ForegroundColor Yellow
        Write-Host ("      起服务：npm run dev -- --host 0.0.0.0 --port {0}" -f $Port) -ForegroundColor DarkGray
    }

    Write-Host ''
    Write-Host ("已放行 TCP {0}（来源：{1}），规则名 {2}" -f $Port, $remote, $ruleName) -ForegroundColor Green
    Write-Host '手机（同一局域网）可以打开：'
    Get-NetIPAddress -AddressFamily IPv4 |
        Where-Object { $_.IPAddress -notlike '127.*' -and $_.IPAddress -notlike '169.254.*' } |
        ForEach-Object { Write-Host ("  http://{0}:{1}" -f $_.IPAddress, $Port) }
    Write-Host ''
    Write-Host '按 Enter 撤销放行并退出……' -ForegroundColor DarkGray
    Read-Host | Out-Null
}
finally {
    Remove-TempRule
    Unregister-Event -SourceIdentifier PowerShell.Exiting -ErrorAction SilentlyContinue
    Write-Host ("已撤销放行：{0}" -f $ruleName) -ForegroundColor Green
}
