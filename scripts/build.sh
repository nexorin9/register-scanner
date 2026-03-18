#!/bin/bash
# build.sh - Linux/Mac 构建脚本
# 用于构建 register-scanner 发布包

set -e

echo "========================================"
echo "Register Scanner - 构建脚本"
echo "========================================"
echo ""

# 项目目录
PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BUILD_DIR="${PROJECT_DIR}/dist"
RELEASE_DIR="${PROJECT_DIR}/release"

echo "项目目录: ${PROJECT_DIR}"
echo "构建目录: ${BUILD_DIR}"
echo "发布目录: ${RELEASE_DIR}"
echo ""

# 清理旧的构建
echo "[1/5] 清理旧的构建文件..."
rm -rf "${BUILD_DIR}"
rm -rf "${RELEASE_DIR}"
mkdir -p "${BUILD_DIR}"
mkdir -p "${RELEASE_DIR}"

# 复制必要文件
echo "[2/5] 复制项目文件..."

# 复制源代码
cp -r "${PROJECT_DIR}/src" "${BUILD_DIR}/"

# 复制 public 资源
cp -r "${PROJECT_DIR}/public" "${BUILD_DIR}/"

# 复制数据目录
if [ -d "${PROJECT_DIR}/data" ]; then
    cp -r "${PROJECT_DIR}/data" "${BUILD_DIR}/"
fi

# 复制文档
cp "${PROJECT_DIR}/README.md" "${BUILD_DIR}/"
cp "${PROJECT_DIR}/package.json" "${BUILD_DIR}/"

# 复制 .env.example
if [ -f "${PROJECT_DIR}/.env.example" ]; then
    cp "${PROJECT_DIR}/.env.example" "${BUILD_DIR}/.env"
fi

# 复制许可证
if [ -f "${PROJECT_DIR}/LICENSE" ]; then
    cp "${PROJECT_DIR}/LICENSE" "${BUILD_DIR}/"
fi

# 复制 CHANGELOG
if [ -f "${PROJECT_DIR}/CHANGELOG.md" ]; then
    cp "${PROJECT_DIR}/CHANGELOG.md" "${BUILD_DIR}/"
fi

# 创建发布包
echo "[3/5] 创建发布包..."

RELEASE_NAME="register-scanner-$(date +%Y%m%d)"
RELEASE_PACKAGE="${RELEASE_DIR}/${RELEASE_NAME}"

# 复制构建目录到发布目录
cp -r "${BUILD_DIR}" "${RELEASE_PACKAGE}"

# 创建 package.json（仅包含生产依赖）
echo '{"name":"register-scanner","version":"0.1.0","description":"GRA系统上报效率检查工具","main":"src/server.js","scripts":{"start":"node src/server.js","dev":"node --watch src/server.js"},"keywords":["hospital","gra","reporting","efficiency","duplicate-detection"],"author":"XUNHUAN-MED","license":"MIT"}' > "${RELEASE_PACKAGE}/package.json"

# 创建运行脚本
echo "#!/bin/bash
# Start script for register-scanner
cd \"\$(dirname \"\${BASH_SOURCE[0]}\")\"
node src/server.js" > "${RELEASE_PACKAGE}/start.sh"
chmod +x "${RELEASE_PACKAGE}/start.sh"

echo "[4/5] 压缩发布包..."

# 压缩发布包（排除 node_modules）
cd "${RELEASE_DIR}"
tar -czf "${RELEASE_NAME}.tar.gz" "${RELEASE_NAME}"

echo "[5/5] 生成构建报告..."

cat > "${RELEASE_DIR}/BUILD_REPORT.md" << EOF
# 构建报告

## 构建信息
- **项目**: Register Scanner
- **版本**: 0.1.0
- **构建时间**: $(date)
- **构建系统**: $(uname -s) $(uname -m)

## 构建步骤
1. 清理旧的构建文件
2. 复制项目文件
3. 创建发布包
4. 压缩发布包
5. 生成构建报告

## 构建产物
- 发布包: ${RELEASE_NAME}.tar.gz
- 发布目录: ${RELEASE_NAME}/

## 安装和运行
\`\`\`bash
tar -xzf register-scanner-*.tar.gz
cd register-scanner-*
npm install
npm start
\`\`\`

## 文件清单
- src/ - 源代码
- public/ - 前端资源
- data/ - 示例数据
- package.json - 项目配置
- start.sh - 启动脚本

## 依赖
_run 'npm install' to install dependencies_

## 许可证
MIT

---
*构建由 build.sh 脚本生成*
EOF

echo ""
echo "========================================"
echo "构建完成！"
echo "========================================"
echo ""
echo "发布包位置:"
echo "  ${RELEASE_DIR}/${RELEASE_NAME}.tar.gz"
echo ""
echo "发布包内容:"
echo "  ${RELEASE_DIR}/${RELEASE_NAME}/"
echo ""
echo "大小:"
ls -lh "${RELEASE_DIR}/${RELEASE_NAME}.tar.gz" | awk '{print $5}'
echo ""
