"""find_base.py のテスト。

文字列の読み取りは、そのまま関数を呼んで確かめる。分岐元の判断は、一時フォルダーに
本物の Git リポジトリとリモートを作り、実際にブランチを切って確かめる。

実行: python3 -m unittest discover -s .agents/skills/create-pr/scripts
"""

from __future__ import annotations

import os
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from typing import Optional
from unittest import mock

import find_base
from find_base import LIKELY, SURE, UNSURE, FindBaseError, LogEntry

SCRIPT = Path(find_base.__file__)


class ParseRemoteRefsTest(unittest.TestCase):
    """リモートのブランチの一覧。"""

    def test_reads_default_and_heads(self) -> None:
        refs = find_base.parse_remote_refs(
            'ref: refs/heads/main\tHEAD\n'
            'aaa\tHEAD\n'
            'bbb\trefs/heads/feat/a.b\n'
            'aaa\trefs/heads/main\n'
            'ccc\trefs/pull/1/head\n'
            'ddd\trefs/tags/v1\n'
        )
        self.assertEqual(refs.default, 'main')
        self.assertEqual(refs.heads, ('feat/a.b', 'main'))

    def test_empty_remote_has_no_default(self) -> None:
        self.assertEqual(find_base.parse_remote_refs(''), find_base.RemoteRefs(None, ()))


class ReflogTest(unittest.TestCase):
    """操作の記録の読み取り。記録は新しい順に並ぶ。"""

    def test_parses_time_and_message(self) -> None:
        log = find_base.parse_reflog('b@{200}\tcommit: x\tと y\n壊れた行\nb@{100}\tbranch: Created from HEAD\n')
        self.assertEqual(
            log, [LogEntry(200, 'commit: x\tと y'), LogEntry(100, 'branch: Created from HEAD')]
        )

    def parent(self, made: str, head: Optional[list[LogEntry]] = None) -> Optional[str]:
        return find_base.find_parent('b', 'origin', [LogEntry(100, made)], head or [])

    def test_parent_written_in_creation(self) -> None:
        for source in ('a', 'refs/heads/a', 'origin/a', 'refs/remotes/origin/a', 'a~2', 'a^'):
            with self.subTest(source=source):
                self.assertEqual(self.parent(f'branch: Created from {source}'), 'a')

    def test_parent_with_slash_is_kept(self) -> None:
        self.assertEqual(self.parent('branch: Created from feat/a'), 'feat/a')

    def test_parent_from_checkout(self) -> None:
        for source in ('HEAD', 'HEAD~1'):
            with self.subTest(source=source):
                head = [
                    LogEntry(120, 'checkout: moving from main to b'),
                    LogEntry(110, 'checkout: moving from b to main'),
                    LogEntry(100, 'checkout: moving from a to b'),
                ]
                self.assertEqual(self.parent(f'branch: Created from {source}', head), 'a')

    def test_ignores_checkout_before_creation(self) -> None:
        head = [
            LogEntry(100, 'checkout: moving from a to b'),
            LogEntry(50, 'checkout: moving from old to b'),
        ]
        self.assertEqual(self.parent('branch: Created from HEAD', head), 'a')
        self.assertIsNone(self.parent('branch: Created from HEAD', head[1:]))

    def test_oldest_of_same_second_wins(self) -> None:
        head = [
            LogEntry(100, 'checkout: moving from child to b'),
            LogEntry(100, 'checkout: moving from b to child'),
            LogEntry(100, 'checkout: moving from main to b'),
        ]
        self.assertEqual(self.parent('branch: Created from HEAD', head), 'main')

    def test_ignores_checkout_after_creation(self) -> None:
        head = [LogEntry(150, 'checkout: moving from other to b')]
        self.assertIsNone(self.parent('branch: Created from HEAD', head))

    def test_newest_cut_wins(self) -> None:
        log = [
            LogEntry(300, 'commit: b2'),
            LogEntry(200, 'branch: Reset to a'),
            LogEntry(100, 'branch: Created from main'),
        ]
        self.assertEqual(find_base.find_parent('b', 'origin', log, []), 'a')

    def test_does_not_mix_up_similar_names(self) -> None:
        head = [LogEntry(100, 'checkout: moving from main to feat-b')]
        self.assertIsNone(self.parent('branch: Created from HEAD', head))

    def test_no_clue(self) -> None:
        self.assertIsNone(find_base.find_parent('b', 'origin', [], []))
        # 「branch: Created from 」より長い説明でも、その切れ端を名前とみなさない
        self.assertIsNone(self.parent('commit: 雨の日のステージを足して、難しさを調整する'))
        self.assertIsNone(self.parent('branch: Created from refs/remotes/origin/b'))

    def test_past_names(self) -> None:
        log = [LogEntry(1, 'Branch: renamed refs/heads/old to refs/heads/b')]
        self.assertEqual(find_base.past_names('b', log), ['b', 'old'])

    def test_was_rebased(self) -> None:
        self.assertTrue(find_base.was_rebased([LogEntry(1, 'rebase (finish): refs/heads/b onto abc')]))
        self.assertTrue(
            find_base.was_rebased([LogEntry(1, 'pull --rebase (finish): refs/heads/b onto abc')])
        )
        self.assertFalse(find_base.was_rebased([LogEntry(1, 'commit: b1')]))


def clean_environment() -> dict[str, str]:
    """使う人の Git の設定や、フックから呼ばれたときの環境変数に左右されない環境変数。"""
    kept = {name: value for name, value in os.environ.items() if not name.startswith('GIT_')}
    return {
        **kept,
        'GIT_CONFIG_GLOBAL': os.devnull,
        'GIT_CONFIG_NOSYSTEM': '1',
        'GIT_AUTHOR_NAME': 'test',
        'GIT_AUTHOR_EMAIL': 'test@example.invalid',
        'GIT_COMMITTER_NAME': 'test',
        'GIT_COMMITTER_EMAIL': 'test@example.invalid',
    }


class GitTestCase(unittest.TestCase):
    """main に 2 つのコミットがある、リモートつきのリポジトリを用意する。"""

    # 毎回作ると遅いので、初めに 1 つだけ作り、テストごとに複製する
    template: Optional[Path] = None

    def setUp(self) -> None:
        environment = mock.patch.dict(os.environ, clean_environment(), clear=True)
        environment.start()
        self.addCleanup(environment.stop)
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.root = Path(folder.name) / 'root'
        self.work = self.root / 'work'
        self.clock = 1_700_000_000
        if GitTestCase.template is None:
            GitTestCase.template = self.make_template()
        shutil.copytree(GitTestCase.template, self.root)
        self.clock += 100

    def make_template(self) -> Path:
        folder = tempfile.TemporaryDirectory()
        unittest.addModuleCleanup(folder.cleanup)
        root = Path(folder.name)
        self.git('init', '-q', '--bare', '-b', 'main', 'remote', cwd=root)
        self.git('init', '-q', '-b', 'main', 'work', cwd=root)
        # 複製しても使えるように、リモートの場所は相対パスで書く
        self.git('remote', 'add', 'origin', '../remote', cwd=root / 'work')
        for name in ('m1', 'm2'):
            self.git('commit', '-q', '--allow-empty', '-m', name, cwd=root / 'work')
        self.git('push', '-q', '-u', 'origin', 'main', cwd=root / 'work')
        return root

    def git(self, *args: str, cwd: Optional[Path] = None) -> str:
        # 操作の記録には秒までしか残らない。待たずに済むよう、1 回ごとに時計を進める
        self.clock += 1
        done = subprocess.run(
            ['git', *args],
            cwd=cwd or self.work,
            env={**os.environ, 'GIT_COMMITTER_DATE': f'{self.clock} +0000'},
            stdin=subprocess.DEVNULL,
            capture_output=True,
            encoding='utf-8',
            check=False,
        )
        if done.returncode != 0:
            self.fail(f'git {" ".join(args)} に失敗した: {done.stderr}')
        return done.stdout.strip()

    def commit(self, name: str) -> None:
        (self.work / f'{name}.txt').write_text(name, encoding='utf-8')
        self.git('add', '-A')
        self.git('commit', '-q', '-m', name)

    def push(self) -> None:
        self.git('push', '-q', '-u', 'origin', 'HEAD')

    def branch(self, name: str, *commits: str, push: bool = False) -> None:
        """今いる場所からブランチを切り、コミットを足す。"""
        self.git('switch', '-q', '-c', name)
        for each in commits:
            self.commit(each)
        if push:
            self.push()

    def switch(self, name: str) -> None:
        self.git('switch', '-q', name)

    def clone_elsewhere(self, branch: str) -> None:
        """別の PC で開いたときのように、操作の記録がないリポジトリに移る。"""
        self.git('clone', '-q', str(self.root / 'remote'), str(self.root / 'clone'), cwd=self.root)
        self.work = self.root / 'clone'
        self.switch(branch)

    def assert_base(self, base: Optional[str], certainty: str, reason: str = '') -> find_base.Report:
        report = find_base.find_base(self.work)
        found = report.decision
        self.assertEqual((found.base, found.certainty), (base, certainty), found.reason)
        self.assertIn(reason, found.reason)
        return report


class CutFromDefaultTest(GitTestCase):
    """既定のブランチから切った場合。"""

    def test_default_has_moved_on(self) -> None:
        self.branch('a', 'a1')
        self.switch('main')
        self.commit('m3')
        self.push()
        self.switch('a')
        report = self.assert_base('main', SURE)
        self.assertEqual((report.branch, report.remote, report.commits), ('a', 'origin', 1))

    def test_remote_branch_was_named(self) -> None:
        self.git('switch', '-q', '-c', 'b', 'origin/main')
        self.commit('b1')
        self.assert_base('main', SURE)

    def test_child_is_not_taken_for_parent(self) -> None:
        """履歴では、自分から切った子のほうが main より近い。"""
        self.branch('a', 'a1', push=True)
        self.branch('child', 'c1', push=True)
        self.switch('a')
        self.commit('a2')
        report = self.assert_base('main', SURE)
        self.assertEqual(report.candidates[0].name, 'child')

    def test_sibling_is_ignored(self) -> None:
        self.branch('a', 'a1', push=True)
        self.switch('main')
        self.branch('b', 'b1')
        report = self.assert_base('main', SURE)
        self.assertEqual([each.name for each in report.candidates], ['main', 'a'])

    def test_rebased_onto_newer_default(self) -> None:
        self.branch('a', 'a1')
        self.switch('main')
        self.commit('m3')
        self.push()
        self.switch('a')
        self.git('rebase', '-q', 'main')
        self.assert_base('main', SURE)

    def test_reset_onto_another_branch(self) -> None:
        self.branch('a', 'a1', push=True)
        self.switch('main')
        self.branch('b', 'b1')
        self.git('reset', '-q', '--hard', 'origin/a')
        self.commit('b2')
        self.assert_base(None, UNSURE, '付け替えた')

    def test_moved_onto_another_branch(self) -> None:
        self.branch('a', 'a1', push=True)
        self.switch('main')
        self.branch('b', 'b1')
        self.git('rebase', '-q', 'a')
        self.assert_base(None, UNSURE, '付け替えた')


class CutFromAnotherBranchTest(GitTestCase):
    """ほかの作業用のブランチから切った場合。"""

    def test_parent_is_pushed(self) -> None:
        self.branch('a', 'a1', push=True)
        self.branch('b', 'b1')
        report = self.assert_base('a', SURE)
        self.assertEqual(report.commits, 1)

    def test_parent_name_is_japanese(self) -> None:
        self.branch('機能/おもち', 'a1', push=True)
        self.branch('b', 'b1')
        self.assert_base('機能/おもち', SURE)

    def test_parent_is_merged(self) -> None:
        self.branch('a', 'a1', push=True)
        self.branch('b', 'b1')
        self.switch('main')
        self.git('merge', '-q', '--no-ff', '-m', 'a を取り込む', 'a')
        self.push()
        self.switch('b')
        self.assert_base('main', SURE, '取り込み済み')

    def test_parent_is_merged_elsewhere(self) -> None:
        """GitHub の画面でマージしたときのように、手元の控えが古い。"""
        self.branch('a', 'a1', push=True)
        self.branch('b', 'b1')
        first = self.work
        self.clone_elsewhere('main')
        self.git('merge', '-q', '--no-ff', '-m', 'a を取り込む', 'origin/a')
        self.push()
        self.work = first
        self.assert_base('main', SURE, '取り込み済み')

    def test_no_commits_since_parent(self) -> None:
        self.branch('a', 'a1', push=True)
        self.branch('b')
        with self.assertRaisesRegex(FindBaseError, 'a に対して、新しいコミットがない'):
            find_base.find_base(self.work)

    def test_parent_is_not_pushed(self) -> None:
        self.branch('a', 'a1')
        self.branch('b', 'b1')
        self.assert_base(None, UNSURE, 'まだプッシュされていない')

    def test_parent_is_deleted(self) -> None:
        self.branch('a', 'a1', push=True)
        self.branch('b', 'b1')
        self.switch('main')
        self.git('push', '-q', 'origin', '--delete', 'a')
        self.git('branch', '-q', '-D', 'a')
        self.switch('b')
        self.assert_base('main', LIKELY, 'a がリモートにない')

    def test_parent_was_pushed_and_is_gone(self) -> None:
        self.branch('a', 'a1', push=True)
        self.branch('b', 'b1')
        self.git('push', '-q', 'origin', '--delete', 'a')
        self.assert_base(None, UNSURE, 'リモートから消えている')

    def test_default_was_merged_in(self) -> None:
        self.branch('a', 'a1', push=True)
        self.branch('b', 'b1')
        self.switch('main')
        self.commit('m3')
        self.push()
        self.switch('b')
        self.git('merge', '-q', '-m', 'main を取り込む', 'main')
        self.assert_base('a', SURE)

    def test_moved_onto_default(self) -> None:
        self.branch('a', 'a1', push=True)
        self.branch('b', 'b1')
        self.git('rebase', '-q', '--onto', 'main', 'a', 'b')
        self.assert_base('main', LIKELY, '付け替えた')

    def test_rebased_onto_newer_parent(self) -> None:
        self.branch('a', 'a1', push=True)
        self.branch('b', 'b1')
        self.switch('a')
        self.commit('a2')
        self.push()
        self.switch('b')
        self.git('rebase', '-q', 'a')
        self.assertEqual(self.assert_base('a', SURE).commits, 1)

    def test_only_parent_was_rebased(self) -> None:
        self.branch('a', 'a1', push=True)
        self.branch('b', 'b1')
        self.switch('main')
        self.commit('m3')
        self.push()
        self.switch('a')
        self.git('rebase', '-q', 'main')
        self.git('push', '-q', '--force', 'origin', 'a')
        self.switch('b')
        self.assert_base('a', SURE)

    def test_cut_again_from_another_branch(self) -> None:
        self.branch('b', 'x1')
        self.switch('main')
        self.branch('a', 'a1', push=True)
        self.git('switch', '-q', '-C', 'b')
        self.commit('b1')
        self.assert_base('a', SURE)

    def test_cut_again_from_default(self) -> None:
        self.branch('a', 'a1', push=True)
        self.branch('b', 'x1')
        self.git('switch', '-q', '-C', 'b', 'origin/main')
        self.commit('b1')
        self.assert_base('main', SURE)

    def test_moves_before_cutting_again_do_not_count(self) -> None:
        for move in (('rebase', '-q', '--force-rebase', 'HEAD~1'), ('reset', '-q', '--hard', 'HEAD~1')):
            with self.subTest(move=move[0]):
                name = f'b-{move[0]}'
                self.switch('main')
                self.branch(name, f'{name}-1', f'{name}-2')
                self.git(*move)
                self.git('switch', '-q', '-C', name, 'origin/main')
                self.commit(f'{name}-3')
                self.branch(f'child-{name}', f'{name}-4', push=True)
                self.switch(name)
                self.commit(f'{name}-5')
                self.assert_base('main', SURE)

    def test_unpushed_parent_that_follows_default(self) -> None:
        self.git('switch', '-q', '-c', 'a', 'origin/main')
        self.commit('a1')
        self.branch('b', 'b1')
        self.assert_base(None, UNSURE, 'まだプッシュされていない')

    def test_reset_to_default(self) -> None:
        self.branch('a', 'a1', push=True)
        self.branch('b', 'x1')
        self.git('reset', '-q', '--hard', 'origin/main')
        self.commit('b1')
        self.assert_base(None, UNSURE, 'a のコミットを含んでいない')

    def test_branch_was_renamed(self) -> None:
        self.branch('a', 'a1', push=True)
        self.branch('old', 'b1')
        self.git('branch', '-m', 'new')
        self.assert_base('a', SURE)

    def test_same_name_was_used_before(self) -> None:
        self.branch('b', 'x1')
        self.switch('main')
        self.git('branch', '-q', '-D', 'b')
        self.branch('a', 'a1', push=True)
        self.branch('b', 'b1')
        self.assert_base('a', SURE)

    def test_cut_in_worktree(self) -> None:
        self.branch('a', 'a1', push=True)
        self.git('worktree', 'add', '-q', '-b', 'b', str(self.root / 'tree'), 'a')
        self.work = self.root / 'tree'
        self.commit('b1')
        self.assert_base('a', SURE)

    def test_worktree_without_start_and_detour(self) -> None:
        """切った元が記録に残らない。あとの寄り道を、切った元と取り違えない。"""
        self.branch('a', 'a1', push=True)
        self.git('worktree', 'add', '-q', '-b', 'b', str(self.root / 'tree'))
        self.work = self.root / 'tree'
        self.commit('b1')
        self.switch('main')
        self.switch('b')
        self.assert_base(None, UNSURE, '見分けられない')

    def test_long_lived_parent_at_same_place_as_default(self) -> None:
        for name in ('develop', 'development', 'dev', 'staging', 'production', 'release/1.0', 'release-2'):
            with self.subTest(name=name):
                self.switch('main')
                self.branch(name, push=True)
                self.branch(f'from-{name}', f'{name}-work'.replace('/', '-'))
                self.assert_base(name, SURE)

    def test_short_lived_name_that_starts_like_long_lived(self) -> None:
        self.branch('dev/foo', 'a1', push=True)
        self.branch('b', 'b1')
        self.git('push', '-q', 'origin', 'dev/foo:main')
        self.assert_base('main', SURE, '取り込み済み')

    def test_moved_from_long_lived_onto_default(self) -> None:
        self.branch('develop', 'd1', push=True)
        self.branch('b', 'b1')
        self.git('rebase', '-q', '--onto', 'main', 'develop', 'b')
        self.assert_base('main', LIKELY, '付け替えた')

    def test_tidied_up_after_cut_from_long_lived(self) -> None:
        """切ったときに親だけのコミットがなければ、含んでいなくても付け替えた証拠にならない。"""
        self.branch('develop', push=True)
        self.branch('b', 'b1', 'b2')
        self.git('rebase', '-q', '--force-rebase', 'HEAD~1')
        self.switch('develop')
        self.commit('d1')
        self.push()
        self.switch('b')
        self.assert_base('develop', SURE)

    def test_main_is_not_default(self) -> None:
        self.branch('develop', 'd1', push=True)
        self.git('symbolic-ref', 'HEAD', 'refs/heads/develop', cwd=self.root / 'remote')
        self.switch('main')
        self.branch('hotfix', 'h1')
        self.assert_base('main', SURE)


class NoRecordTest(GitTestCase):
    """操作の記録がない場合。"""

    def test_only_default_is_near(self) -> None:
        self.branch('a', 'a1', push=True)
        self.clone_elsewhere('a')
        self.assert_base('main', LIKELY, '記録がない')

    def test_cannot_tell_parent_from_child(self) -> None:
        self.branch('a', 'a1', push=True)
        self.branch('b', 'b1', push=True)
        self.clone_elsewhere('b')
        report = self.assert_base(None, UNSURE, '見分けられない')
        self.assertIsNone(report.commits)
        self.assertEqual([each.name for each in report.candidates], ['a', 'main'])

    def test_branch_containing_all_of_mine_is_not_parent(self) -> None:
        self.branch('a', 'a1', push=True)
        self.branch('child', 'c1', push=True)
        self.clone_elsewhere('a')
        report = self.assert_base('main', LIKELY)
        self.assertEqual([each.name for each in report.candidates], ['main'])

    def test_merged_branch_is_not_candidate(self) -> None:
        self.branch('done', 'd1', push=True)
        self.switch('main')
        self.git('merge', '-q', '--ff-only', 'done')
        self.push()
        self.branch('a', 'a1', push=True)
        self.clone_elsewhere('a')
        report = self.assert_base('main', LIKELY)
        self.assertEqual([each.name for each in report.candidates], ['main'])

    def test_branch_deleted_on_remote_is_not_candidate(self) -> None:
        """リモートで消されても、手元には控えが残る。"""
        self.branch('a', 'a1', push=True)
        self.branch('b', 'b1', push=True)
        first = self.work
        self.clone_elsewhere('b')
        self.git('push', '-q', 'origin', '--delete', 'a', cwd=first)
        report = self.assert_base('main', LIKELY)
        self.assertEqual([each.name for each in report.candidates], ['main'])

    def test_cut_from_commit(self) -> None:
        self.git('switch', '-q', '--detach', 'HEAD~1')
        self.branch('b', 'b1')
        self.assert_base('main', LIKELY, '記録がない')


class ConfigTest(GitTestCase):
    """持ち主が分岐元を指定してある場合。"""

    def setUp(self) -> None:
        super().setUp()
        self.branch('a', 'a1', push=True)
        self.switch('main')
        self.branch('b', 'b1')

    def test_config_wins(self) -> None:
        self.git('config', 'branch.b.gh-merge-base', 'a')
        self.assert_base('a', SURE, 'gh-merge-base')

    def test_config_points_to_missing_branch(self) -> None:
        self.git('config', 'branch.b.gh-merge-base', 'none')
        self.assert_base(None, UNSURE, 'none が、リモートにない')


class ErrorTest(GitTestCase):
    """調べられない場合。"""

    def assert_error(self, message: str, path: Optional[Path] = None, remote: str = 'origin') -> None:
        with self.assertRaisesRegex(FindBaseError, message):
            find_base.find_base(path or self.work, remote)

    def test_on_default_branch(self) -> None:
        self.assert_error('既定のブランチ main の上にいる')

    def test_no_commits(self) -> None:
        self.branch('a')
        self.assert_error('新しいコミットがない')

    def test_detached(self) -> None:
        self.git('switch', '-q', '--detach')
        self.assert_error('ブランチの上にいない')

    def test_remote_name_is_not_an_option(self) -> None:
        self.branch('a', 'a1')
        trace = self.root / 'trace'
        with self.assertRaises(FindBaseError):
            find_base.find_base(self.work, f'--upload-pack=touch {trace};')
        self.assertFalse(trace.exists())

    def test_git_is_missing(self) -> None:
        with mock.patch.dict(os.environ, {'PATH': str(self.root)}):
            self.assert_error('git が見つからない')

    def test_unknown_remote(self) -> None:
        self.branch('a', 'a1')
        self.assert_error('リモート none から取得できない', remote='none')

    def test_outside_repository(self) -> None:
        outside = self.root / 'outside'
        outside.mkdir()
        self.assert_error('リポジトリの中ではない', path=outside)


class CommandTest(GitTestCase):
    """コマンドとして呼んだときの、出力と終了コード。"""

    def call(self, *args: str) -> tuple[int, list[str]]:
        done = subprocess.run(
            [sys.executable, str(SCRIPT), *args],
            cwd=self.work,
            # 日本語を扱わない端末でも、文字化けや停止をしないことも確かめる
            env={**os.environ, 'LC_ALL': 'C', 'PYTHONUTF8': '0', 'PYTHONCOERCECLOCALE': '0'},
            stdin=subprocess.DEVNULL,
            capture_output=True,
            encoding='utf-8',
            check=False,
        )
        self.assertEqual(done.stderr, '')
        return done.returncode, done.stdout.splitlines()

    def test_found(self) -> None:
        self.branch('a', 'a1')
        self.assertEqual(
            self.call(),
            (
                0,
                [
                    'branch=a',
                    'remote=origin',
                    'base=main',
                    'commits=1',
                    'certainty=確実',
                    'reason=操作の記録では、main から切っている',
                    'candidate=main (1 コミット)',
                ],
            ),
        )

    def test_unsure(self) -> None:
        self.branch('a', 'a1')
        self.branch('b', 'b1')
        code, lines = self.call('origin')
        self.assertEqual(code, 3)
        self.assertIn('base=', lines)
        self.assertIn('candidate=main (2 コミット)', lines)
        self.assertFalse([line for line in lines if line.startswith('commits=')])

    def test_other_remote_name(self) -> None:
        self.git('remote', 'rename', 'origin', 'upstream')
        self.git('switch', '-q', '-c', 'a')
        self.commit('a1')
        self.git('push', '-q', 'upstream', 'a')
        self.git('switch', '-q', '-c', 'b', 'upstream/a')
        self.commit('b1')
        code, lines = self.call('upstream')
        self.assertEqual(code, 0)
        self.assertEqual(lines[1:3], ['remote=upstream', 'base=a'])

    def test_shows_five_nearest_candidates(self) -> None:
        for index in range(6):
            self.branch(f'x{index}', f'c{index}', push=True)
        self.clone_elsewhere('x5')
        self.commit('last')
        _, lines = self.call()
        shown = [line.split('=')[1].split()[0] for line in lines if line.startswith('candidate=')]
        self.assertEqual(shown, ['x4', 'x3', 'x2', 'x1', 'x0'])

    def test_error(self) -> None:
        code, lines = self.call()
        self.assertEqual(code, 1)
        self.assertEqual(lines, ['error=既定のブランチ main の上にいる。先に作業用のブランチを切る'])


if __name__ == '__main__':
    unittest.main()
