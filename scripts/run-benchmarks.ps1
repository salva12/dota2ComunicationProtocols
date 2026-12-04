param(
  [ValidateRange(1, 10000)]
  [int]$Vus = 10,
  [ValidateRange(1, 86400)]
  [int]$DurationSeconds = 30,
  [ValidateRange(0, 3600)]
  [int]$WarmupSeconds = 5
)

$ErrorActionPreference = 'Stop'
$repoRoot = Split-Path -Parent $PSScriptRoot
$resultsDirectory = Join-Path $repoRoot 'benchmarks\results'
$null = New-Item -ItemType Directory -Force -Path $resultsDirectory

function Convert-MemoryToBytes([string]$value) {
  if ($value -notmatch '^\s*([\d.]+)\s*([KMG]i?B)') { return $null }
  $amount = [double]$Matches[1]
  $unit = $Matches[2]
  switch -Regex ($unit) {
    '^K' { return [long]($amount * 1KB) }
    '^M' { return [long]($amount * 1MB) }
    '^G' { return [long]($amount * 1GB) }
  }
}

function Get-ContainerStats([string]$containerId) {
  $line = docker stats --no-stream --format '{{.CPUPerc}}|{{.MemUsage}}' $containerId
  if ($LASTEXITCODE -ne 0 -or $line -notmatch '^([\d.]+)%\|(.+?)\s*/') { return $null }
  return @{
    cpuPercent = [double]$Matches[1]
    memoryBytes = Convert-MemoryToBytes $Matches[2]
  }
}

function Get-ResourceSummary($samples) {
  if ($samples.Count -eq 0) { throw 'No Docker resource samples were collected.' }
  $cpu = @($samples | ForEach-Object { $_.cpuPercent })
  $memory = @($samples | ForEach-Object { $_.memoryBytes })
  return @{
    cpuPercentAverage = [math]::Round(($cpu | Measure-Object -Average).Average, 2)
    memoryBytesAverage = [long](($memory | Measure-Object -Average).Average)
    memoryBytesPeak = [long](($memory | Measure-Object -Maximum).Maximum)
    sampleCount = $samples.Count
  }
}

function Wait-ForHealthyServices {
  $deadline = (Get-Date).AddMinutes(3)
  $services = @('postgres', 'rest-api', 'graphql-api', 'grpc-api')
  do {
    $allHealthy = $true
    foreach ($service in $services) {
      $id = docker compose ps -q $service
      if (-not $id) { $allHealthy = $false; break }
      $health = docker inspect --format='{{.State.Health.Status}}' $id
      if ($health -ne 'healthy') { $allHealthy = $false; break }
    }
    if ($allHealthy) { return }
    Start-Sleep -Seconds 2
  } while ((Get-Date) -lt $deadline)
  throw 'Timed out waiting for PostgreSQL and API health checks.'
}

Push-Location $repoRoot
try {
  Write-Host 'Building and starting PostgreSQL and all API services...'
  docker compose up -d --build postgres rest-api graphql-api grpc-api developer-portal
  if ($LASTEXITCODE -ne 0) { throw 'Docker Compose failed to start the benchmark dependencies.' }
  Wait-ForHealthyServices

  $runs = [System.Collections.Generic.List[object]]::new()
  foreach ($scenario in @('in-memory', 'postgres')) {
    foreach ($protocol in @('rest', 'graphql', 'grpc')) {
      $runId = "$scenario-$protocol"
      $summaryName = "raw-$runId.json"
      $summaryPath = Join-Path $resultsDirectory $summaryName
      $logPath = Join-Path $env:TEMP "dota-benchmark-$runId.log"
      $exitPath = "$logPath.exit"
      Remove-Item -LiteralPath $summaryPath -Force -ErrorAction SilentlyContinue
      Remove-Item -LiteralPath $exitPath -Force -ErrorAction SilentlyContinue

      $targetService = switch ($protocol) {
        'rest' { 'rest-api' }
        'graphql' { 'graphql-api' }
        'grpc' { 'grpc-api' }
      }
      $targetId = docker compose ps -q $targetService
      $postgresId = docker compose ps -q postgres
      if (-not $targetId -or -not $postgresId) { throw "Unable to find Docker containers for $runId." }

      $dockerArguments = @(
        'compose', '--profile', 'benchmark', 'run', '--rm',
        '-e', "PROTOCOL=$protocol",
        '-e', "SCENARIO=$scenario",
        '-e', "VUS=$Vus",
        '-e', "DURATION_SECONDS=$DurationSeconds",
        '-e', "WARMUP_SECONDS=$WarmupSeconds",
        '-e', "SUMMARY_PATH=/results/$summaryName",
        'benchmark-runner', 'run', '/scripts/protocol-benchmark.js'
      )
      Write-Host "Running $protocol / $scenario ($Vus VUs, ${WarmupSeconds}s warm-up + ${DurationSeconds}s measured)..."
      $job = Start-Job -ScriptBlock {
        param($arguments, $outputPath, $workingDirectory)
        Set-Location -LiteralPath $workingDirectory
        & docker @arguments *> $outputPath
        $code = $LASTEXITCODE
        Set-Content -LiteralPath "$outputPath.exit" -Value $code
        if ($code -ne 0) { throw "Docker Compose k6 run exited with code $code." }
      } -ArgumentList (,$dockerArguments), $logPath, $repoRoot

      $apiSamples = [System.Collections.Generic.List[object]]::new()
      $postgresSamples = [System.Collections.Generic.List[object]]::new()
      while ($job.State -in @('Running', 'NotStarted')) {
        $apiStat = Get-ContainerStats $targetId
        $dbStat = Get-ContainerStats $postgresId
        if ($apiStat) { $apiSamples.Add($apiStat) }
        if ($dbStat) { $postgresSamples.Add($dbStat) }
        Start-Sleep -Seconds 1
        $job = Get-Job -Id $job.Id
      }
      Receive-Job -Job $job -ErrorAction SilentlyContinue | Out-Null
      $jobState = $job.State
      $k6ExitCode = if (Test-Path -LiteralPath $exitPath) { [int](Get-Content -Raw -LiteralPath $exitPath) } else { 1 }
      Remove-Job -Job $job

      if ($jobState -ne 'Completed' -or $k6ExitCode -ne 0) {
        if (Test-Path -LiteralPath $logPath) { Get-Content -LiteralPath $logPath | Write-Host }
        throw "k6 failed during $runId."
      }
      if (-not (Test-Path -LiteralPath $summaryPath)) {
        if (Test-Path -LiteralPath $logPath) { Get-Content -LiteralPath $logPath | Write-Host }
        throw "k6 did not produce a summary for $runId."
      }
      $summary = Get-Content -Raw -LiteralPath $summaryPath | ConvertFrom-Json
      $metrics = $summary.metrics
      $latencyValues = $metrics.benchmark_duration_ms.values
      $requestCount = [long]$metrics.benchmark_requests.values.count
      $errorCount = [long]$metrics.benchmark_errors.values.count
      $runs.Add(@{
        protocol = $protocol
        scenario = $scenario
        requests = $requestCount
        errors = $errorCount
        errorRate = [math]::Round([double]$metrics.benchmark_error_rate.values.rate, 6)
        rps = [math]::Round($requestCount / $DurationSeconds, 2)
        latencyMs = @{
          p50 = [math]::Round([double]$latencyValues.'p(50)', 3)
          p95 = [math]::Round([double]$latencyValues.'p(95)', 3)
          p99 = [math]::Round([double]$latencyValues.'p(99)', 3)
        }
        apiContainer = (Get-ResourceSummary $apiSamples)
        postgresContainer = (Get-ResourceSummary $postgresSamples)
      })
      Remove-Item -LiteralPath $summaryPath -Force
      Remove-Item -LiteralPath $logPath -Force -ErrorAction SilentlyContinue
      Remove-Item -LiteralPath $exitPath -Force -ErrorAction SilentlyContinue
    }
  }

  $timestamp = (Get-Date).ToUniversalTime().ToString('o')
  $result = @{
    generatedAt = $timestamp
    configuration = @{
      vus = $Vus
      durationSeconds = $DurationSeconds
      warmupSeconds = $WarmupSeconds
      heroId = 2
    }
    results = $runs
  }
  $json = $result | ConvertTo-Json -Depth 10
  $historyName = "run-$((Get-Date).ToUniversalTime().ToString('yyyyMMddTHHmmssZ')).json"
  $utf8WithoutBom = New-Object System.Text.UTF8Encoding($false)
  [System.IO.File]::WriteAllText((Join-Path $resultsDirectory $historyName), $json, $utf8WithoutBom)
  [System.IO.File]::WriteAllText((Join-Path $resultsDirectory 'latest.json'), $json, $utf8WithoutBom)
  Write-Host "Benchmark complete. Actual results saved to benchmarks/results/$historyName"
  $portalPort = if ($env:PORTAL_PORT) { $env:PORTAL_PORT } else { '8080' }
  Write-Host "View the comparison dashboard at http://localhost:$portalPort/benchmark.html"
}
finally {
  Pop-Location
}
