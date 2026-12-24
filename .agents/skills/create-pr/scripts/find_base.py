#!/usr/bin/env python3
"""今いるブランチの分岐元を探す。

Git は「どのブランチから分かれたか」を記録しない。履歴の形だけで決めると、
自分から分かれた子のブランチを、親と取り違えることがある。そこで、手元に残る
操作の記録（reflog）を先に見て、なければ履歴の近さで推定する。

使い方: python3 find_base.py [リモート名]
出力:   branch / remote / base / commits / certainty / reason / candidate
終了コード: 0 = 決まった、2 = 決めきれない（candidate から選ぶ）、1 = 調べられない

Python 3.9 以上で動く。標準ライブラリのほかは使わない。
"""

from __future__ import annotations

import argparse
import re
import subprocess
import sys
from dataclasses import dataclass
from pathlib import Path
from typing import Optional, Sequence

SURE = '確実'
LIKELY = '推定'
UNSURE = '要確認'

EXIT_FOUND = 0
EXIT_ERROR = 1
EXIT_UNSURE = 2

# 作業が終わっても残り続けるブランチ。既定のブランチと同じ位置にあっても、取り込み済みとはみなさない
LONG_LIVED = re.compile(r'develop|development|dev|staging|release|release[/-].+')

CREATED_FROM = 'branch: Created from '
CHECKOUT_FROM = 'checkout: moving from '


class FindBaseError(Exception):
    """分岐元を調べられない理由。"""


@dataclass(frozen=True)
class RemoteRefs:
    """リモートにあるブランチ。"""

    default: Optional[str]
    heads: tuple[str, ...]


@dataclass(frozen=True)
class LogEntry:
    """操作の記録の 1 行。"""

    time: int
    message: str


@dataclass(frozen=True)
class Candidate:
    """分岐元の候補。"""

    name: str
    # 候補にはなくて、今のブランチにあるコミットの数
    commits: int


@dataclass(frozen=True)
class Decision:
    """分岐元と、そう決めた理由。決めきれないときは base が None。"""

    base: Optional[str]
    certainty: str
    reason: str


@dataclass(frozen=True)
class Report:
    """調べた結果。"""

    branch: str
    remote: str
    decision: Decision
    commits: Optional[int]
    candidates: tuple[Candidate, ...]


# ---- 文字列の読み取り（Git を呼ばない） ----


def parse_remote_refs(text: str) -> RemoteRefs:
    """`git ls-remote --symref` の出力を読む。"""
    default = None
    heads = []
    for line in text.splitlines():
        left, _, ref = line.partition('\t')
        if left.startswith('ref: '):
            if ref == 'HEAD':
                default = left[len('ref: ') :].removeprefix('refs/heads/')
        elif ref.startswith('refs/heads/'):
            heads.append(ref.removeprefix('refs/heads/'))
    return RemoteRefs(default, tuple(heads))


def parse_reflog(text: str) -> list[LogEntry]:
    """`名前@{時刻}<タブ>内容` の並びを読む。新しい順のまま返す。"""
    entries = []
    for line in text.splitlines():
        found = re.match(r'.*?@\{(\d+)\}\t(.*)', line)
        if found:
            entries.append(LogEntry(int(found[1]), found[2]))
    return entries


def past_names(branch: str, log: Sequence[LogEntry]) -> list[str]:
    """今の名前と、名前を変える前の名前。"""
    names = [branch]
    for entry in log:
        found = re.fullmatch(r'Branch: renamed refs/heads/(.+) to refs/heads/.+', entry.message)
        if found:
            names.append(found[1])
    return names


def left_from(log: Sequence[LogEntry], names: Sequence[str], since: int) -> Optional[str]:
    """names のどれかへ初めて移ったときに、いた場所。

    同じ名前のブランチを消して切り直していることがあるので、切った時刻より前の記録は見ない。
    """
    source = None
    for entry in log:
        if entry.time < since or not entry.message.startswith(CHECKOUT_FROM):
            continue
        for name in names:
            tail = f' to {name}'
            if entry.message.endswith(tail):
                source = entry.message[len(CHECKOUT_FROM) : -len(tail)]
    return source


def find_parent(
    branch: str, remote: str, branch_log: Sequence[LogEntry], head_log: Sequence[LogEntry]
) -> Optional[str]:
    """操作の記録から、ブランチを切った元の名前を探す。分からなければ None。"""
    if not branch_log or not branch_log[-1].message.startswith(CREATED_FROM):
        return None
    made = branch_log[-1]
    source: Optional[str] = strip_position(made.message[len(CREATED_FROM) :])
    if source == 'HEAD':
        source = left_from(head_log, past_names(branch, branch_log), made.time)
    if not source:
        return None
    name = source.removeprefix('refs/heads/').removeprefix('refs/remotes/').removeprefix(f'{remote}/')
    # リモートの同じ名前のブランチを取ってきただけなら、分岐元の手がかりにならない
    return None if name == branch else name


def strip_position(name: str) -> str:
    """`main~2` や `main^` の、位置を表す部分を取る。"""
    return re.sub(r'[~^].*', '', name)


def was_rebased(log: Sequence[LogEntry]) -> bool:
    """別の場所へ付け替えた跡があるか。"""
    return any(re.search(r'rebase.*finish', entry.message) for entry in log)


# ---- Git に尋ねる ----


class Repository:
    """手元のリポジトリと、そのリモート。"""

    def __init__(self, path: Path, remote: str) -> None:
        self.path = path
        self.remote = remote

    def run(self, *args: str) -> 'subprocess.CompletedProcess[str]':
        try:
            return subprocess.run(
                ['git', *args],
                cwd=self.path,
                stdin=subprocess.DEVNULL,
                capture_output=True,
                encoding='utf-8',
                errors='replace',
                check=False,
            )
        except FileNotFoundError as error:
            raise FindBaseError('git が見つからない') from error

    def succeeds(self, *args: str) -> bool:
        return self.run(*args).returncode == 0

    def read(self, *args: str) -> str:
        """出力を返す。失敗したら空文字。"""
        done = self.run(*args)
        return done.stdout.strip() if done.returncode == 0 else ''

    def require(self, problem: str, *args: str) -> str:
        """出力を返す。失敗したら、Git の説明を添えて止まる。"""
        done = self.run(*args)
        if done.returncode != 0:
            detail = ' '.join(done.stderr.split())
            raise FindBaseError(f'{problem}（{detail}）' if detail else problem)
        return done.stdout.strip()

    def remote_ref(self, name: str) -> str:
        return f'refs/remotes/{self.remote}/{name}'

    def has(self, ref: str) -> bool:
        return self.succeeds('rev-parse', '--verify', '--quiet', ref)

    def is_ancestor(self, older: str, newer: str) -> bool:
        return self.succeeds('merge-base', '--is-ancestor', older, newer)

    def reflog(self, ref: str) -> list[LogEntry]:
        return parse_reflog(self.read('reflog', 'show', '--date=unix', '--format=%gd%x09%gs', ref))


# ---- 分岐元を決める ----


class BaseFinder:
    """1 つのブランチの分岐元を探す。"""

    def __init__(self, repo: Repository) -> None:
        self.repo = repo
        remote = repo.remote
        repo.require('Git のリポジトリの中ではない', 'rev-parse', '--git-dir')
        self.branch = repo.read('symbolic-ref', '--quiet', '--short', 'HEAD')
        if not self.branch:
            raise FindBaseError('ブランチの上にいない')
        repo.require(f'リモート {remote} から取得できない', 'fetch', '--quiet', remote)
        refs = parse_remote_refs(
            repo.require(f'リモート {remote} を調べられない', 'ls-remote', '--symref', remote)
        )
        if not refs.default:
            raise FindBaseError('リモートの既定のブランチが分からない')
        self.default = refs.default
        if self.branch == self.default:
            raise FindBaseError(
                f'既定のブランチ {self.default} の上にいる。先に作業用のブランチを切る'
            )
        # 消されたブランチの控えが手元に残っていることがあるので、今リモートにある物だけを使う
        self.heads = [name for name in refs.heads if repo.has(repo.remote_ref(name))]
        if self.default not in self.heads:
            raise FindBaseError(f'{remote}/{self.default} が手元にない')
        if self.commits_since(self.default) == 0:
            raise FindBaseError(f'{self.default} に対して、新しいコミットがない')

    def commits_since(self, name: str) -> int:
        """name にはなくて、今のブランチにあるコミットの数。"""
        return int(self.repo.read('rev-list', '--count', f'{self.repo.remote_ref(name)}..HEAD') or 0)

    def in_default(self, ref: str) -> bool:
        """ref までの履歴が、既定のブランチにすべて入っているか。"""
        return self.repo.is_ancestor(ref, self.repo.remote_ref(self.default))

    def forked_inside_default(self, ref: str) -> bool:
        """ref と分かれた場所が、既定のブランチの中にあるか。"""
        shared = self.repo.read('merge-base', ref, 'HEAD')
        return bool(shared) and self.in_default(shared)

    def candidates(self) -> list[Candidate]:
        """履歴が近い順の候補。今のブランチを丸ごと含む物と、取り込み済みの物は外す。"""
        found = []
        for name in self.heads:
            ref = self.repo.remote_ref(name)
            if name == self.branch:
                continue
            if name != self.default and (self.repo.is_ancestor('HEAD', ref) or self.in_default(ref)):
                continue
            found.append(Candidate(name, self.commits_since(name)))
        # 同じ近さなら、既定のブランチを先にする
        return sorted(found, key=lambda each: (each.commits, each.name != self.default, each.name))

    def find(self) -> Report:
        candidates = self.candidates()
        decision = self.decide(candidates[0].name)
        return Report(
            branch=self.branch,
            remote=self.repo.remote,
            decision=decision,
            commits=None if decision.base is None else self.commits_since(decision.base),
            candidates=tuple(candidates),
        )

    def decide(self, nearest: str) -> Decision:
        """決め手の強い順に調べる。"""
        fixed = self.repo.read('config', '--get', f'branch.{self.branch}.gh-merge-base')
        if fixed:
            return self.decide_by_config(fixed)

        log = self.repo.reflog(f'refs/heads/{self.branch}')
        parent = find_parent(self.branch, self.repo.remote, log, self.repo.reflog('HEAD'))
        if parent in self.heads:
            return self.decide_by_parent(parent, nearest, was_rebased(log))
        return self.decide_by_history(parent, nearest)

    def decide_by_config(self, fixed: str) -> Decision:
        """持ち主が決めてあれば、それに従う。gh と同じ設定を使う。"""
        if fixed in self.heads:
            return Decision(fixed, SURE, '設定 gh-merge-base で指定されている')
        return Decision(None, UNSURE, f'設定 gh-merge-base の {fixed} が、リモートにない')

    def decide_by_parent(self, parent: str, nearest: str, rebased: bool) -> Decision:
        """切った元が分かっていて、リモートにもある場合。"""
        default = self.default
        straight = Decision(parent, SURE, f'操作の記録では、{parent} から切っている')
        if parent == default:
            if rebased and nearest != default:
                return Decision(
                    None, UNSURE, f'{default} から切ったあと、別の場所へ付け替えた（rebase）跡がある'
                )
            return straight
        if LONG_LIVED.fullmatch(parent):
            return straight
        ref = self.repo.remote_ref(parent)
        if self.in_default(ref):
            return Decision(
                default, SURE, f'{parent} から切ったが、{parent} は {default} に取り込み済み'
            )
        if rebased and self.forked_inside_default(ref):
            return Decision(
                default, LIKELY, f'{parent} から切ったあと、{default} へ付け替えた（rebase）跡がある'
            )
        return straight

    def decide_by_history(self, parent: Optional[str], nearest: str) -> Decision:
        """切った元が分からないか、リモートにない場合。"""
        local = f'refs/heads/{parent}'
        if parent and self.repo.has(local):
            if not self.forked_inside_default(local):
                return Decision(
                    None, UNSURE, f'{parent} から切っているが、{parent} がまだプッシュされていない'
                )
        if parent and not re.fullmatch(r'[0-9a-f]{7,40}', parent):
            why = f'切った元の {parent} がリモートにない'
        else:
            why = 'どのブランチから切ったかの記録がない'
        if nearest == self.default:
            return Decision(nearest, LIKELY, f'{why}。履歴がいちばん近い {nearest} とした')
        # 既定のブランチ以外が近いときは、履歴の形だけでは親か子かが決まらない
        return Decision(None, UNSURE, f'{why}。{nearest} が親か子かを見分けられない')


def find_base(path: Path, remote: str = 'origin') -> Report:
    """path のリポジトリで、今いるブランチの分岐元を探す。"""
    return BaseFinder(Repository(path, remote)).find()


# ---- 出力 ----


def format_report(report: Report) -> str:
    decision = report.decision
    lines = [
        f'branch={report.branch}',
        f'remote={report.remote}',
        f'base={decision.base or ""}',
    ]
    if report.commits is not None:
        lines.append(f'commits={report.commits}')
    lines += [f'certainty={decision.certainty}', f'reason={decision.reason}']
    lines += [f'candidate={each.name} ({each.commits} コミット)' for each in report.candidates[:5]]
    return '\n'.join(lines)


def main(argv: Optional[Sequence[str]] = None) -> int:
    parser = argparse.ArgumentParser(description='今いるブランチの分岐元を探す')
    parser.add_argument('remote', nargs='?', default='origin', help='リモート名（初めは origin）')
    options = parser.parse_args(argv)
    try:
        report = find_base(Path.cwd(), options.remote)
    except FindBaseError as error:
        print(f'error={error}')
        return EXIT_ERROR
    print(format_report(report))
    return EXIT_FOUND if report.decision.base else EXIT_UNSURE


if __name__ == '__main__':
    # 端末の設定によらず、日本語をそのまま出す
    sys.stdout.reconfigure(encoding='utf-8')
    sys.exit(main())
