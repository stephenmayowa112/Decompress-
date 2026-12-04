# Run Supabase migrations
# This script applies the database schema to your Supabase project

Write-Host "🚀 Decompress Supabase Migration Script" -ForegroundColor Cyan
Write-Host ""

# Check if Supabase CLI is installed
$supabaseCli = Get-Command supabase -ErrorAction SilentlyContinue

if (-not $supabaseCli) {
    Write-Host "❌ Supabase CLI not found!" -ForegroundColor Red
    Write-Host ""
    Write-Host "Install it with:" -ForegroundColor Yellow
    Write-Host "  npm install -g supabase" -ForegroundColor Yellow
    Write-Host ""
    Write-Host "Or use Option B in the README to run migrations manually." -ForegroundColor Yellow
    exit 1
}

Write-Host "✅ Supabase CLI found" -ForegroundColor Green
Write-Host ""

# Check for .env.local
if (-not (Test-Path ".env.local")) {
    Write-Host "❌ .env.local not found!" -ForegroundColor Red
    exit 1
}

Write-Host "📋 Loading environment variables..." -ForegroundColor Yellow
Get-Content .env.local | ForEach-Object {
    if ($_ -match '^\s*([^#][^=]+?)\s*=\s*(.+?)\s*$') {
        $name = $matches[1]
        $value = $matches[2] -replace '^"', '' -replace '"$', ''
        [Environment]::SetEnvironmentVariable($name, $value, 'Process')
    }
}

$projectUrl = $env:NEXT_PUBLIC_SUPABASE_URL
$serviceKey = $env:SUPABASE_SERVICE_ROLE_KEY
$dbPassword = $env:SUPABASE_DB_PASSWORD

if (-not $projectUrl -or -not $dbPassword) {
    Write-Host "❌ Missing environment variables!" -ForegroundColor Red
    Write-Host "   Required: NEXT_PUBLIC_SUPABASE_URL and SUPABASE_DB_PASSWORD" -ForegroundColor Red
    exit 1
}

# Extract project ref from URL
$projectRef = $projectUrl -replace 'https://(.+?)\.supabase\.co', '$1'

Write-Host "📡 Connecting to Supabase project: $projectRef" -ForegroundColor Cyan
Write-Host ""

# Link to Supabase project
Write-Host "🔗 Linking to your Supabase project..." -ForegroundColor Yellow
supabase link --project-ref $projectRef --password $dbPassword

if ($LASTEXITCODE -ne 0) {
    Write-Host "❌ Failed to link to Supabase project" -ForegroundColor Red
    exit 1
}

Write-Host "✅ Linked successfully" -ForegroundColor Green
Write-Host ""

# Run migrations
Write-Host "📦 Running database migrations..." -ForegroundColor Yellow
Write-Host ""

supabase db push

if ($LASTEXITCODE -ne 0) {
    Write-Host "❌ Migration failed" -ForegroundColor Red
    exit 1
}

Write-Host ""
Write-Host "✅ Migration completed successfully!" -ForegroundColor Green
Write-Host ""
Write-Host "🎉 Your Decompress database schema is now deployed!" -ForegroundColor Cyan
Write-Host ""
Write-Host "Next steps:" -ForegroundColor Yellow
Write-Host "  1. Run 'npm run dev' to start the development server" -ForegroundColor White
Write-Host "  2. Navigate to http://localhost:3000" -ForegroundColor White
Write-Host "  3. Test the new Supabase integration" -ForegroundColor White
