# ============================================================
# Markdown Studio - Makefile
# Electron + Vue 3 + electron-vite 项目（pnpm 管理依赖）
# 用法: make <target>（Windows 下可使用 mingw32-make）
# ============================================================

PNPM ?= pnpm

.DEFAULT_GOAL := help

.PHONY: help install dev build start smoke package dir clean rebuild

help: ## 显示所有可用目标
	@echo "Markdown Studio 可用目标："
	@echo "  make install  安装依赖（pnpm install）"
	@echo "  make dev      启动开发模式（热更新 + Electron 窗口）"
	@echo "  make build    构建 main / preload / renderer 到 out/"
	@echo "  make start    预览构建产物"
	@echo "  make smoke    构建并运行自动化冒烟测试"
	@echo "  make package  打包 Windows 安装程序（NSIS，输出到 dist/）"
	@echo "  make dir      仅生成免安装目录（不产出安装包）"
	@echo "  make clean    清理 out/ 与 dist/"
	@echo "  make rebuild  清理后重新构建"

install: ## 安装项目依赖
	$(PNPM) install

dev: ## 启动开发模式（热更新 + Electron 窗口）
	$(PNPM) run dev

build: ## 构建 main / preload / renderer 到 out/
	$(PNPM) run build

start: build ## 预览构建产物（依赖构建结果）
	$(PNPM) run start

smoke: ## 构建并运行自动化冒烟测试（脚本内部会先构建）
	$(PNPM) run smoke

package: ## 打包 Windows 安装程序（NSIS，输出到 dist/）
	$(PNPM) run build:win

dir: ## 生成免安装目录（不产出安装包）
	$(PNPM) run build:dir

clean: ## 清理构建产物 out/ 与 dist/
	node -e "const fs=require('fs');for(const d of ['out','dist'])fs.rmSync(d,{recursive:true,force:true})"

rebuild: clean build ## 清理后重新构建
