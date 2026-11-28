.PHONY: setup setup-sandbox dev build test lint format

# 新しいフロントエンド（Electron + React + TypeScript）は desktop/ にある。
# 旧版は `python3 server.py` で起動する。
# ディレクトリ名を app/ にしないこと。直下の旧 app.js と衝突し、Electron が app.js を読み込む。
setup:
	mise install
	cd desktop && pnpm install

# Ubuntu 24.04: opt in to a per-checkout AppArmor profile.
setup-sandbox:
	sh scripts/setup-electron-sandbox.sh

dev:
	@cd desktop && pnpm dev || { status=$$?; \
		if [ "$$(cat /proc/sys/kernel/apparmor_restrict_unprivileged_userns 2>/dev/null)" = 1 ]; then \
			echo 'SUID sandbox エラーで停止した場合は make setup-sandbox を実行してください。' >&2; \
		fi; exit $$status; }

build:
	cd desktop && pnpm build

test:
	cd desktop && pnpm test

lint:
	cd desktop && pnpm lint

format:
	cd desktop && pnpm format
