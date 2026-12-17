param(
    [string]$ProjectRoot = (Split-Path $PSScriptRoot -Parent)
)
$ErrorActionPreference = 'Stop'
$ProjectRoot = (Resolve-Path -LiteralPath $ProjectRoot).Path
$config = Get-Content -LiteralPath (Join-Path $ProjectRoot 'scripts/gmc-runtime.json') -Raw | ConvertFrom-Json
$production = Get-Content -LiteralPath (Join-Path $ProjectRoot 'build/production.json') -Raw | ConvertFrom-Json
$downloads = Join-Path $ProjectRoot 'build/downloads'
New-Item -ItemType Directory -Force -Path $downloads | Out-Null

function Get-VerifiedArchive {
    param([string]$Url, [string]$Name, [string]$Sha256)
    if ($Sha256 -notmatch '^[0-9a-f]{64}$') { throw "Invalid checksum for $Name" }
    $archive = Join-Path $downloads $Name
    if (!(Test-Path -LiteralPath $archive)) {
        Write-Host "Downloading $Name"
        Invoke-WebRequest -Uri $Url -OutFile $archive
    }
    if ((Get-FileHash -LiteralPath $archive -Algorithm SHA256).Hash.ToLowerInvariant() -ne $Sha256) {
        throw "Checksum mismatch for $archive. Review/update scripts/gmc-runtime.json and remove the stale download before retrying."
    }
    return $archive
}

$editorArchive = Get-VerifiedArchive $config.godot.url $config.godot.archive $config.godot.sha256
$editorDirectory = Join-Path $ProjectRoot 'build/godot-editor'
Expand-Archive -LiteralPath $editorArchive -DestinationPath $editorDirectory -Force
$godot = Join-Path $editorDirectory $config.godot.executable
$version = & $godot --version
if ($LASTEXITCODE -ne 0 -or "$version" -notmatch "^$([regex]::Escape($config.godot.version))\.stable") {
    throw "Expected Godot $($config.godot.version).stable, got $version"
}

$project = Join-Path $ProjectRoot 'godot/GMCDisplay'
$media = Join-Path $ProjectRoot 'build/media'
New-Item -ItemType Directory -Force -Path $media | Out-Null
$pack = Join-Path $media ($production.mediaName + '.pck')
# Never accept an old pack after a failed import/export.
if (Test-Path -LiteralPath $pack) { Remove-Item -LiteralPath $pack }
& $godot --headless --path $project --import
if ($LASTEXITCODE -ne 0) { throw 'Godot import failed' }
& $godot --headless --path $project --export-pack 'GMC Pack' $pack
if ($LASTEXITCODE -ne 0 -or !(Test-Path -LiteralPath $pack) -or (Get-Item -LiteralPath $pack).Length -eq 0) {
    throw 'Godot PCK export failed'
}

foreach ($target in $config.targets) {
    $url = "https://github.com/$($config.repository)/releases/download/$($config.releaseTag)/$($target.archive)"
    $archive = Get-VerifiedArchive $url $target.archive $target.sha256
    $destination = Join-Path $ProjectRoot "build/runtimes/$($target.name)"
    New-Item -ItemType Directory -Force -Path $destination | Out-Null
    if ($target.archive.EndsWith('.zip')) {
        Expand-Archive -LiteralPath $archive -DestinationPath $destination -Force
    } else {
        & tar -xzf $archive -C $destination
        if ($LASTEXITCODE -ne 0) { throw "Could not unpack $archive" }
    }
    foreach ($name in @('plugin.cfg', "plugin-gmc.$($target.extension)", "libgodot.$($target.extension)")) {
        $file = Join-Path $destination "gmc/$name"
        if (!(Test-Path -LiteralPath $file) -or (Get-Item -LiteralPath $file).Length -eq 0) {
            throw "Missing runtime file: $file"
        }
    }
}
Write-Host "Exported $pack and staged all GMC runtimes."
