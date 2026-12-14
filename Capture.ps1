$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
dotnet build KeyView.csproj -c Release
if ($LASTEXITCODE) { throw 'Build failed' }
Add-Type -AssemblyName System.Drawing
Add-Type -AssemblyName UIAutomationClient
Add-Type -AssemblyName UIAutomationTypes
Add-Type 'using System; using System.Runtime.InteropServices;
public class Bounds {
 [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out System.Drawing.Rectangle r);
}' -ReferencedAssemblies System.Drawing
$p = Start-Process '.\bin\Release\net8.0-windows\KeyView.exe' -PassThru
try {
    for ($i=0; $i -lt 60; $i++) {
        Start-Sleep -Milliseconds 500
        $p.Refresh()
        if ($p.MainWindowTitle -like '*KeyView' -and $p.MainWindowTitle.Length -gt 10) { break }
    }
    $h = $p.MainWindowHandle
    $root = [Windows.Automation.AutomationElement]::FromHandle($h)
    foreach ($id in 'Pictures','TextOnly','Video') {
        $condition = [Windows.Automation.PropertyCondition]::new(
            [Windows.Automation.AutomationElement]::AutomationIdProperty,$id)
        $radio = $root.FindFirst([Windows.Automation.TreeScope]::Descendants,$condition)
        $radio.GetCurrentPattern([Windows.Automation.SelectionItemPattern]::Pattern).Select()
        Start-Sleep -Seconds 2
        $rect = New-Object Drawing.Rectangle
        if (![Bounds]::GetWindowRect($h,[ref]$rect)) { throw 'Window not found' }
        $bmp = [Drawing.Bitmap]::new(($rect.Width-$rect.X),($rect.Height-$rect.Y))
        $g = [Drawing.Graphics]::FromImage($bmp)
        try {
            $g.CopyFromScreen($rect.X,$rect.Y,0,0,$bmp.Size)
            $bmp.Save("$PSScriptRoot\screenshots\WPF-$id.png",[Drawing.Imaging.ImageFormat]::Png)
        } finally { $g.Dispose(); $bmp.Dispose() }
    }
} finally { $p.CloseMainWindow() | Out-Null }
