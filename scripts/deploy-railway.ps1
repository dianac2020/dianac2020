# Este script asume que ya tienes configurada la variable de entorno DATABASE_URL
# apuntando a tu base de datos de producción (por ejemplo, Railway/Vercel/SQL Server).
# No se incluye ninguna cadena de conexión aquí para evitar tocar bases de datos ajenas.
if (-not $env:DATABASE_URL) {
    Write-Host "DATABASE_URL no está configurada. Configure la cadena de conexión de PRODUCCIÓN antes de ejecutar este script." -ForegroundColor Red
    exit 1
}

Write-Host "1. Generando cliente Prisma para Producción..." -ForegroundColor Green
cmd /c "npx prisma generate --schema=prisma/schema.prod.prisma"

Write-Host "2. Subiendo esquema de base de datos a Producción..." -ForegroundColor Green
cmd /c "npx prisma db push --schema=prisma/schema.prod.prisma"

if ($LASTEXITCODE -eq 0) {
    Write-Host "3. Ejecutando semillas (seeds) en Producción..." -ForegroundColor Green
    cmd /c "npx prisma db seed"
} else {
    Write-Host "Error al subir el esquema. Verifique la conexión." -ForegroundColor Red
}

Write-Host "4. Restaurando entorno local (SQLite)..." -ForegroundColor Green
$env:DATABASE_URL = "file:./mf-fintech.dev.db"
cmd /c "npx prisma generate --schema=prisma/schema.prisma"

Write-Host "Despliegue completado." -ForegroundColor Green
