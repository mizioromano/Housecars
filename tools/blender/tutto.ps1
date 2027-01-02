# Rifà tutte le auto, le sagome d'ombra e l'insegna, poi alleggerisce i file. Uso: .\tutto.ps1 [nomi]
param([string[]]$Auto = @('gt', 'monoposto', 'barchetta', 'rally', 'prototipo', 'muscolo'), [string]$Blender = 'blender.exe')
foreach ($c in $Auto) { "== $c"; & $Blender -b --factory-startup -P "$PSScriptRoot\$c.py" -- cuoci 2>$null | Select-String 'FILE|GLB|Error' }
& $Blender -b --factory-startup -P "$PSScriptRoot\ombre.py" 2>$null | Select-String 'OMBRA|Error'
& $Blender -b --factory-startup -P "$PSScriptRoot\titolo.py" -- cuoci 2>$null | Select-String 'GLB|Error'
& (Get-Item (Join-Path (Split-Path (Get-Command $Blender).Source) '*\python\bin\python.exe')).FullName "$PSScriptRoot\stringi.py"
