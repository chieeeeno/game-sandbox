"""秘匿情報の検査が、本当に見つけるかのテスト。

今のリポジトリには見つかる物がないので、設定が壊れても検査は成功のままになる。
一時フォルダーのリポジトリに偽の鍵を入れ、本番と同じ設定で見つかることを確かめる。
偽の鍵は、このファイル自身が見つからないように、動かすたびに作る。

実行: python3 -m unittest discover -s .github/scripts
"""

from __future__ import annotations

import os
import random
import shutil
import string
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

SCRIPT = Path(__file__).with_name('secret_scan.py')
CONFIG = SCRIPT.parents[2] / '.gitleaks.toml'
GITLEAKS = os.environ.get('GITLEAKS') or shutil.which('gitleaks')


# CI では GITLEAKS を指定しているので、飛ばされない
@unittest.skipUnless(GITLEAKS, 'gitleaks が入っていない')
class SecretScanTest(unittest.TestCase):
    def setUp(self) -> None:
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.root = Path(folder.name) / 'work'
        self.root.mkdir()
        letters = string.ascii_letters + string.digits
        self.key = 'ghp_' + ''.join(random.SystemRandom().choices(letters, k=36))
        self.git('init', '-q', '-b', 'main')
        shutil.copy(CONFIG, self.root)
        self.commit('README.md', 'はじめ')

    def environment(self) -> dict[str, str]:
        kept = {name: value for name, value in os.environ.items() if not name.startswith('GIT_')}
        who = {f'GIT_{role}_{key}': value for role in ('AUTHOR', 'COMMITTER')
               for key, value in (('NAME', 'test'), ('EMAIL', 'test@example.invalid'))}
        return {**kept, **who, 'GIT_CONFIG_GLOBAL': os.devnull, 'GIT_CONFIG_NOSYSTEM': '1', 'GITLEAKS': str(GITLEAKS)}

    def git(self, *args: str) -> str:
        done = subprocess.run(
            ['git', *args], cwd=self.root, env=self.environment(), capture_output=True, encoding='utf-8', check=False
        )
        self.assertEqual(done.returncode, 0, done.stderr)
        return done.stdout.strip()

    def write(self, name: str, text: str) -> None:
        path = self.root / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(text + '\n', encoding='utf-8')

    def commit(self, name: str, text: str) -> None:
        self.write(name, text)
        self.git('add', '-A')
        self.git('commit', '-q', '-m', name)

    def merge_with_key(self) -> None:
        """マージコミットに、直接鍵を足す。"""
        self.git('switch', '-q', '-c', 'side')
        self.commit('side.txt', 'x')
        self.git('switch', '-q', 'main')
        self.commit('main.txt', 'y')
        self.git('merge', '-q', '--no-commit', 'side')
        self.commit('key.ts', self.key)

    def scan(self, path: str = '.') -> tuple[int, str]:
        done = subprocess.run(
            [sys.executable, str(SCRIPT), path],
            cwd=self.root,
            env=self.environment(),
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
            encoding='utf-8',
            check=False,
        )
        self.assertNotIn(self.key, done.stdout, '見つけた値がログに出ている')
        return done.returncode, done.stdout

    def assert_found(self, rule: str) -> str:
        code, output = self.scan()
        self.assertEqual(code, 1, output)
        self.assertRegex(output, rf'RuleID: +{rule}\n')
        return output

    def assert_clean(self) -> None:
        code, output = self.scan()
        self.assertEqual(code, 0, output)

    def test_nothing_to_find(self) -> None:
        self.assert_clean()

    def test_committed_key(self) -> None:
        self.commit('key.ts', self.key)
        output = self.assert_found('github-pat')
        # どちらの検査でも見つかり、除外に使う形が、両方ログに出る
        self.assertIn(f'{self.git("rev-parse", "HEAD")}:key.ts:github-pat:1', output)
        self.assertRegex(output, r'Fingerprint: +key\.ts:github-pat:1\n')

    def test_key_removed_later(self) -> None:
        self.commit('key.ts', self.key)
        self.commit('key.ts', '消した')
        self.assert_found('github-pat')

    def test_key_added_in_merge_and_removed_later(self) -> None:
        self.merge_with_key()
        self.commit('key.ts', '消した')
        self.assert_found('github-pat')

    def test_uncommitted_key(self) -> None:
        self.write('key.ts', self.key)
        self.assert_found('github-pat')

    def test_env_file(self) -> None:
        for name in ('.env', 'games/x/.env.local'):
            with self.subTest(name=name):
                self.write(name, 'A=1')
                self.assert_found('env-file')
                (self.root / name).unlink()

    def test_env_example(self) -> None:
        self.commit('.env.example', 'A=')
        self.assert_clean()
        self.commit('.env.example', f'A={self.key}')
        self.assert_found('github-pat')

    def test_key_in_another_branch(self) -> None:
        self.git('switch', '-q', '-c', 'other')
        self.commit('key.ts', self.key)
        self.git('switch', '-q', 'main')
        self.assert_clean()

    def test_ignored_without_commit_number(self) -> None:
        """README で案内している除外の書き方。コミットの番号が変わっても効く。"""
        self.commit('key.ts', self.key)
        self.commit('.gitleaksignore', 'key.ts:github-pat:1')
        self.assert_clean()
        self.git('commit', '-q', '--amend', '-m', '番号を変える')
        self.git('rebase', '-q', '--force-rebase', '--root')
        self.assert_clean()

    def test_incomplete_history(self) -> None:
        self.commit('key.ts', self.key)
        self.commit('key.ts', '消した')
        self.git('clone', '-q', '--depth', '1', self.root.as_uri(), '../shallow')
        self.assertEqual(self.scan('../shallow')[0], 2)

    def test_gitleaks_is_missing(self) -> None:
        done = subprocess.run(
            [sys.executable, str(SCRIPT)],
            cwd=self.root,
            env={**self.environment(), 'GITLEAKS': str(self.root / 'none')},
            capture_output=True,
            encoding='utf-8',
            check=False,
        )
        self.assertEqual(done.returncode, 2)
        self.assertIn('error=gitleaks を動かせない', done.stdout)


if __name__ == '__main__':
    unittest.main()
