# Renders tools/voice-lines.json to raw WAVs in tools/voice-raw/ using the
# Windows OneCore speech voices (Windows 10/11). Then run:
#   node tools/process-voices.mjs
# These are PLACEHOLDER voices for development; replace with recorded actors.
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$cfg = Get-Content (Join-Path $root 'voice-lines.json') -Raw | ConvertFrom-Json
$outDir = Join-Path $root 'voice-raw'
New-Item -ItemType Directory -Force $outDir | Out-Null
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$null = [Windows.Media.SpeechSynthesis.SpeechSynthesizer, Windows.Media.SpeechSynthesis, ContentType = WindowsRuntime]
$null = [Windows.Storage.Streams.DataReader, Windows.Storage.Streams, ContentType = WindowsRuntime]
$asTask = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' })[0]
function Await($op, $type) { $t = $asTask.MakeGenericMethod($type).Invoke($null, @($op)); $t.Wait(-1) | Out-Null; $t.Result }
$synth = New-Object Windows.Media.SpeechSynthesis.SpeechSynthesizer
$count = 0
foreach ($p in $cfg.lines.PSObject.Properties) {
  $id = $p.Name
  if ($id -like '_*') { continue }
  $spk = $id.Split('.')[0]
  $s = $cfg.speakers.$spk
  $i = 0
  foreach ($text in $p.Value) {
    $out = Join-Path $outDir "$id.$i.wav"
    if ((Test-Path $out) -and -not $env:QC_REGEN) { $i++; continue }  # keep existing renders unless QC_REGEN is set
    $safe = [System.Security.SecurityElement]::Escape($text)
    $ssml = "<speak version=`"1.0`" xmlns=`"http://www.w3.org/2001/10/synthesis`" xml:lang=`"en-GB`"><voice name=`"$($s.voice)`"><prosody pitch=`"$($s.pitch)`" rate=`"$($s.rate)`">$safe</prosody></voice></speak>"
    $stream = Await ($synth.SynthesizeSsmlToStreamAsync($ssml)) ([Windows.Media.SpeechSynthesis.SpeechSynthesisStream])
    $reader = New-Object Windows.Storage.Streams.DataReader($stream.GetInputStreamAt(0))
    $null = Await ($reader.LoadAsync([uint32]$stream.Size)) ([uint32])
    $bytes = New-Object byte[] $stream.Size; $reader.ReadBytes($bytes)
    [IO.File]::WriteAllBytes($out, $bytes)
    $i++; $count++
  }
}
"rendered $count clips to $outDir"
