#!/usr/bin/env python3
"""秘匿情報が紛れていないかを、gitleaks で調べる。

CI、テスト、手元の確認で、同じ検査をするためにまとめてある。

使い方: python3 .github/scripts/secret_scan.py [リポジトリの場所]
        gitleaks は PATH から探す。環境変数 GITLEAKS で場所を指定できる
終了コード: 0 = 見つからない、1 = 見つかった、2 = 調べられない

Python 3.9 以上で動く。標準ライブラリのほかは使わない。
"""

from __future__ import annotations

import os
import subprocess
import sys
from pathlib import Path
from typing import Optional, Sequence

# CI のログはだれでも読めるので、見つけた値は伏せる
COMMON = ('--redact', '--verbose', '--no-banner')

SCANS = (
    # 途中のコミットで消した物も見つける。ふつうの git log はマージコミットの差分を
    # 出さないので、マージのときに足した物も出るように指定する
    ('コミットの履歴', ('git', *COMMON, '--log-opts=--diff-merges=first-parent HEAD', '.')),
    ('今のファイル', ('dir', *COMMON, '.')),
)


def scan(repository: Path, gitleaks: str) -> int:
    """すべての検査をして、終了コードを返す。1 つめで見つかっても、残りも調べる。"""
    shallow = subprocess.run(
        ['git', 'rev-parse', '--is-shallow-repository'],
        cwd=repository,
        capture_output=True,
        encoding='utf-8',
        check=False,
    )
    if shallow.stdout.strip() != 'false':
        print('error=履歴がそろっていないか、Git のリポジトリではないので、調べられない', flush=True)
        return 2
    worst = 0
    for name, arguments in SCANS:
        print(f'== {name}を調べる', flush=True)
        try:
            code = subprocess.run([gitleaks, *arguments], cwd=repository, check=False).returncode
        except OSError as error:
            print(f'error=gitleaks を動かせない（{error}）', flush=True)
            return 2
        worst = max(worst, code if code in (0, 1) else 2)
    return worst


def main(argv: Optional[Sequence[str]] = None) -> int:
    arguments = sys.argv[1:] if argv is None else argv
    repository = Path(arguments[0]) if arguments else Path.cwd()
    return scan(repository, os.environ.get('GITLEAKS') or 'gitleaks')


if __name__ == '__main__':
    # 端末の設定によらず、日本語をそのまま出す
    sys.stdout.reconfigure(encoding='utf-8')
    sys.exit(main())
