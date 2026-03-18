# build.ps1 - Windows 构建脚本
# 用于构建 register-scanner 发布包

$ErrorActionPreference = "Stop"

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "Register Scanner - 构建脚本" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

# 项目目录
$projectDir = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
$buildDir = Join-Path $projectDir "dist"
$releaseDir = Join-Path $projectDir "release"
$projectName = "register-scanner"

Write-Host "项目目录: $projectDir"
Write-Host "构建目录: $buildDir"
Write-Host "发布目录: $releaseDir"
Write-Host ""

# 清理旧的构建
Write-Host "[1/5] 清理旧的构建文件..." -ForegroundColor Yellow
if (Test-Path $buildDir) {
    Remove-Item -Recurse -Force $buildDir
}
if (Test-Path $releaseDir) {
    Remove-Item -Recurse -Force $releaseDir
}
New-Item -ItemType Directory -Path $buildDir | Out-Null
New-Item -ItemType Directory -Path $releaseDir | Out-Null

# 复制必要文件
Write-Host "[2/5] 复制项目文件..." -ForegroundColor Yellow

# 复制源代码
Copy-Item -Path (Join-Path $projectDir "src") -Destination (Join-Path $buildDir "src") -Recurse

# 复制 public 资源
Copy-Item -Path (Join-Path $projectDir "public") -Destination (Join-Path $buildDir "public") -Recurse

# 复制数据目录
if (Test-Path (Join-Path $projectDir "data")) {
    Copy-Item -Path (Join-Path $projectDir "data") -Destination (Join-Path $buildDir "data") -Recurse
}

# 复制文档
Copy-Item -Path (Join-Path $projectDir "README.md") -Destination (Join-Path $buildDir "README.md")
Copy-Item -Path (Join-Path $projectDir "package.json") -Destination (Join-Path $buildDir "package.json")

# 复制 .env.example
if (Test-Path (Join-Path $projectDir ".env.example")) {
    Copy-Item -Path (Join-Path $projectDir ".env.example") -Destination (Join-Path $buildDir ".env")
}

# 复制许可证
if (Test-Path (Join-Path $projectDir "LICENSE")) {
    Copy-Item -Path (Join-Path $projectDir "LICENSE") -Destination (Join-Path $buildDir "LICENSE")
}

# 复制 CHANGELOG
if (Test-Path (Join-Path $projectDir "CHANGELOG.md")) {
    Copy-Item -Path (Join-Path $projectDir "CHANGELOG.md") -Destination (Join-Path $buildDir "CHANGELOG.md")
}

# 创建发布包
Write-Host "[3/5] 创建发布包..." -ForegroundColor Yellow

$timestamp = Get-Date -Format "yyyyMMdd"
$releaseName = "$projectName-$timestamp"
$releasePackage = Join-Path $releaseDir $releaseName

# 复制构建目录到发布目录
Copy-Item -Path $buildDir -Destination $releasePackage -Recurse

# 创建 package.json（仅包含生产依赖）
@'
{
  "name": "register-scanner",
  "version": "0.1.0",
  "description": "GRA系统上报效率检查工具",
  "main": "src/server.js",
  "scripts": {
    "start": "node src/server.js",
    "dev": "node --watch src/server.js"
  },
  "keywords": ["hospital", "gra", "reporting", "efficiency", "duplicate-detection"],
  "author": "XUNHUAN-MED",
  "license": "MIT"
}
'@ | Set-Content -Path (Join-Path $releasePackage "package.json") -Encoding UTF8

# 创建运行脚本
$startScript = @'
# Start script for register-scanner
cd $PSScriptRoot
node src/server.js
'@
Set-Content -Path (Join-Path $releasePackage "start.ps1") -Value $startScript -Encoding UTF8

Write-Host "[4/5] 压缩发布包..." -ForegroundColor Yellow

# 压缩发布包
$zipFile = Join-Path $releaseDir "$releaseName.zip"
if (Test-Path $zipFile) {
    Remove-Item -Force $zipFile
}

# 使用内置压缩功能
Compress-Archive -Path (Join-Path $releasePackage "\*") -DestinationPath $zipFile -Force

Write-Host "[5/5] 生成构建报告..." -ForegroundColor Yellow

$buildReport = @"
# 构建报告

## 构建信息
- **项目**: Register Scanner
- **版本**: 0.1.0
- **构建时间**: $(Get-Date -Format "yyyy-MM-dd HH:mm:ss")
- **构建系统**: $([System.Environment]::OSVersion.ToString())

## 构建步骤
1. 清理旧的构建文件
2. 复制项目文件
3. 创建发布包
4. 压缩发布包
5. 生成构建报告

## 构建产物
- 发布包: $releaseName.zip
- 发布目录: $releaseName\

## 安装和运行
```powershell
Expand-Archive -Path register-scanner-*.zip
cd register-scanner-*
npm install
npm start
```

## 文件清单
- src/ - 源代码
- public/ - 前端资源
- data/ - 示例数据
- package.json - 项目配置
- start.ps1 - 启动脚本

## 依赖
_run 'npm install' to install dependencies_

## 许可证
MIT

---
*构建由 build.ps1 脚本生成*
"@

Set-Content -Path (Join-Path $releaseDir "BUILD_REPORT.md") -Value $buildReport -Encoding UTF8

Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "构建完成！" -ForegroundColor Green
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "发布包位置:" -ForegroundColor Yellow
Write-Host "  $zipFile"
Write-Host ""
Write-Host "发布包内容:" -ForegroundColor Yellow
Write-Host "  $releasePackage\"
Write-Host ""
Write-Host "大小:" -ForegroundColor Yellow
Get-Item $zipFile | Select-Object Name, @{Name="Size";Expression={"{0:N2} MB" -f ($_.Length / 1MB)}}
Write-Host ""
