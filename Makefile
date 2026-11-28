.PHONY: setup dev build test lint format

# 新しいフロントエンド（Electron + React + TypeScript）は desktop/ にある。
# 旧版は `python3 server.py` で起動する。
# ディレクトリ名を app/ にしないこと。直下の旧 app.js と衝突し、Electron が app.js を読み込む。
setup:
	mise install
	cd desktop && pnpm install

dev:
	cd desktop && pnpm dev

build:
	cd desktop && pnpm build

test:
	cd desktop && pnpm test

lint:
	cd desktop && pnpm lint

format:
	cd desktop && pnpm format
