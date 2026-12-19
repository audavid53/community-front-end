# Build two local archives: the reusable art kit and a runnable project source export.
param([string] $VersionSuffix = '')
$projectRoot = (Resolve-Path (Join-Path $PSScriptRoot '../..')).Path
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem

function Write-ProjectArchive([string] $destination, [string[]] $directories, [string[]] $extraFiles) {
  $stream = [IO.File]::Create($destination)
  $archive = [IO.Compression.ZipArchive]::new($stream, [IO.Compression.ZipArchiveMode]::Create)
  try {
    $files = @()
    foreach ($directory in $directories) {
      $absolute = Join-Path $projectRoot $directory
      $files += Get-ChildItem -LiteralPath $absolute -File -Recurse | ForEach-Object FullName
    }
    foreach ($file in $extraFiles) { $files += Join-Path $projectRoot $file }
    foreach ($file in ($files | Sort-Object -Unique)) {
      # Substring rather than GetRelativePath so Windows PowerShell 5.1 can run it too
      $relative = ([IO.Path]::GetFullPath($file)).Substring($projectRoot.TrimEnd('\').Length + 1).Replace('\', '/')
      [IO.Compression.ZipFileExtensions]::CreateEntryFromFile($archive, $file, $relative, [IO.Compression.CompressionLevel]::Optimal) | Out-Null
    }
  } finally { $archive.Dispose(); $stream.Dispose() }
}

$kitArchive = Join-Path $projectRoot "handoff/career-compass-asset-handoff$VersionSuffix.zip"
Write-ProjectArchive $kitArchive @('handoff/asset-kit') @('HANDOFF.md')
$sourceDirectories = @('src', 'shared', 'server', 'api', 'public', 'scripts', 'docs', 'handoff/asset-kit', 'art-work/refined-v2', 'art-work/environment-v2', 'art-work/sowork-reference/extracted')
$sourceFiles = @('HANDOFF.md', 'CREDITS.md', 'package.json', 'package-lock.json', 'tsconfig.json', 'vite.config.ts', 'tailwind.config.js', 'postcss.config.js', 'index.html', 'asset-workshop.html', 'environment-review.html', 'art-review.html', 'sowork-template.html', 'art-preview.html', 'bake.html', 'art-work/sowork-reference/character_art_database.json', 'art-work/sowork-reference/customizer_config.json')
$sourceFiles += '.gitignore'
$sourceFiles += 'asset-preview.html'
$sourceFiles += @('community-assets.html', 'community-assets.template.html')
$sourceFiles += 'vercel.json'
$sourceArchive = Join-Path $projectRoot "handoff/career-compass-developer-project$VersionSuffix.zip"
Write-ProjectArchive $sourceArchive $sourceDirectories $sourceFiles
Get-Item -LiteralPath $kitArchive, $sourceArchive | Select-Object Name, Length
