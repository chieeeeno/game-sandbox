#!/usr/bin/env python3
"""レビューの結果を、GitHub のプルリクエストに投稿する。

指摘は、差分の該当する行へのコメントにする。GitHub は、差分に出ていない行への
コメントが 1 件でもあると全体を断るので、差分の外の指摘はまとめのほうに書く。
取り込んでよいかは、指摘のランクと、確かめられずに残ったこと（undecided）から決める。

使い方: python3 post_review.py <番号> <結果の JSON> [--dry-run] [--again]
出力:   verdict / inline / outside / carried / url（--dry-run では、送る内容の JSON も出す）
終了コード: 0 = 投稿した（または確かめた）、1 = 投稿していないか、投稿されたか分からない（error= に書く）

Python 3.9 以上で動く。標準ライブラリのほかは使わない。GitHub には gh（2.48 以上）で接続する。
"""

from __future__ import annotations

import argparse
import json
import os
import re
import subprocess
import sys
import time
from collections import Counter
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Mapping, Optional, Sequence
from urllib.parse import quote, urlsplit

# 投稿したものを、あとから見分けるための印。画面には出ない
MARK = '<!-- review-pr -->'

# 投稿の返事が乱れたとき、投稿されたかを見に行くまでの秒数
WAITS = (0, 3, 6)

LGTM = 'LGTM'
FIX_FIRST = '要対応'
UNDECIDED = '判断できない'


class PostError(Exception):
    """投稿できない理由。"""


@dataclass(frozen=True)
class Rank:
    """指摘のランク。"""

    icon: str
    name: str
    # いつまでに対応するか
    when: str
    # 直すまで取り込めないか
    blocks: bool


# 重い順
RANKS: Mapping[str, Rank] = {
    'critical': Rank('🔴', 'Critical', 'すぐに対応（マージ不可）', True),
    'high': Rank('🟠', 'High', 'マージ前に対応', True),
    'medium': Rank('🟡', 'Medium', '後日の対応でよい', False),
    'low': Rank('🔵', 'Low', '対応は任意', False),
}


@dataclass(frozen=True)
class Finding:
    """1 件の指摘。"""

    rank: str
    title: str
    detail: str
    fix: str
    path: Optional[str] = None
    line: Optional[int] = None
    # RIGHT は変更後の行、LEFT は消した行
    side: str = 'RIGHT'
    viewpoints: tuple[str, ...] = ()
    # 前のレビューでコメント済みで、まだ直っていないもの
    posted: bool = False


@dataclass(frozen=True)
class Review:
    """レビューの結果。"""

    head: str
    summary: str
    findings: tuple[Finding, ...]
    # 確かめられず、取り込んでよいかを左右すること
    undecided: tuple[str, ...]
    scope: str


@dataclass(frozen=True)
class PullRequest:
    """投稿先。"""

    number: int
    url: str
    head: str
    state: str

    @property
    def host(self) -> str:
        return urlsplit(self.url).netloc

    @property
    def repository_url(self) -> str:
        return self.url.rsplit('/pull/', 1)[0]

    @property
    def api(self) -> str:
        return f'repos{urlsplit(self.repository_url).path}/pulls/{self.number}'


# ---- 結果の JSON を読む ----


class Reader:
    """JSON の項目を確かめながら読み、おかしな所をまとめて知らせる。"""

    def __init__(self) -> None:
        self.problems: list[str] = []

    def known(self, where: str, data: Mapping[str, Any], names: Sequence[str]) -> None:
        for name in data:
            if name not in names:
                self.problems.append(f'{where}: 知らない項目 {name}')

    def text(self, where: str, data: Mapping[str, Any], name: str) -> str:
        value = data.get(name)
        if isinstance(value, str) and value.strip():
            return value.strip()
        self.problems.append(f'{where}: {name} に文章がない')
        return ''

    def texts(self, where: str, data: Mapping[str, Any], name: str) -> tuple[str, ...]:
        value = data.get(name, [])
        if isinstance(value, list) and all(isinstance(each, str) and each.strip() for each in value):
            return tuple(each.strip() for each in value)
        self.problems.append(f'{where}: {name} は、文章の並びにする')
        return ()

    def finding(self, where: str, data: Any) -> Optional[Finding]:
        if not isinstance(data, dict):
            self.problems.append(f'{where}: 項目の集まりになっていない')
            return None
        self.known(where, data, list(Finding.__dataclass_fields__))
        rank = data.get('rank')
        if not isinstance(rank, str) or rank not in RANKS:
            self.problems.append(f'{where}: rank は {" / ".join(RANKS)} のどれかにする')
        path, line = data.get('path'), data.get('line')
        if path is not None and not (isinstance(path, str) and path and not path.startswith('/')):
            self.problems.append(f'{where}: path は、リポジトリの直下からの場所にする')
        if line is not None and (type(line) is not int or line < 1):
            self.problems.append(f'{where}: line は 1 以上の整数にする')
        if line is not None and path is None:
            self.problems.append(f'{where}: line があるのに path がない')
        side = data.get('side', 'RIGHT')
        if side not in ('RIGHT', 'LEFT'):
            self.problems.append(f'{where}: side は RIGHT か LEFT にする')
        posted = data.get('posted', False)
        if not isinstance(posted, bool):
            self.problems.append(f'{where}: posted は true か false にする')
        return Finding(
            rank=str(rank),
            title=' '.join(self.text(where, data, 'title').split()),
            detail=self.text(where, data, 'detail'),
            fix=self.text(where, data, 'fix'),
            path=path,
            line=line,
            side=side,
            viewpoints=self.texts(where, data, 'viewpoints'),
            posted=posted is True,
        )


def parse_review(text: str) -> Review:
    """結果の JSON を読む。おかしな所があれば、全部並べて止まる。"""
    try:
        data = json.loads(text)
    except json.JSONDecodeError as error:
        raise PostError(f'JSON として読めない（{error}）') from error
    if not isinstance(data, dict):
        raise PostError('JSON のいちばん外側は、項目の集まりにする')
    reader = Reader()
    reader.known('全体', data, list(Review.__dataclass_fields__))
    head = data.get('head')
    if not isinstance(head, str) or not re.fullmatch(r'[0-9a-f]{40}', head):
        reader.problems.append('全体: head は、コミットの 40 文字で書く')
    if 'undecided' not in data:
        reader.problems.append('全体: undecided がない。確かめられなかったことがなければ [] と書く')
    listed = data.get('findings')
    if not isinstance(listed, list):
        reader.problems.append('全体: findings は並びにする。指摘がなければ [] と書く')
        listed = []
    found = [reader.finding(f'指摘 {index}', each) for index, each in enumerate(listed, 1)]
    review = Review(
        head=str(head),
        summary=reader.text('全体', data, 'summary'),
        findings=tuple(each for each in found if each),
        undecided=reader.texts('全体', data, 'undecided'),
        scope=reader.text('全体', data, 'scope'),
    )
    if reader.problems:
        raise PostError('結果の JSON を直す: ' + '、'.join(reader.problems))
    return review


# ---- 投稿の中身を作る ----


def commentable_lines(patch: str) -> dict[str, set[int]]:
    """差分のうち、コメントを付けられる行の番号。"""
    lines: dict[str, set[int]] = {'LEFT': set(), 'RIGHT': set()}
    left = right = 0
    for text in patch.split('\n'):
        header = re.match(r'@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@', text)
        if header:
            left, right = int(header[1]), int(header[2])
        elif text.startswith('+'):
            lines['RIGHT'].add(right)
            right += 1
        elif text.startswith('-'):
            lines['LEFT'].add(left)
            left += 1
        elif text.startswith(' '):
            lines['LEFT'].add(left)
            lines['RIGHT'].add(right)
            left += 1
            right += 1
    return lines


def verdict(review: Review) -> str:
    """取り込んでよいか。"""
    if any(RANKS[each.rank].blocks for each in review.findings):
        return FIX_FIRST
    return UNDECIDED if review.undecided else LGTM


def by_rank(findings: Sequence[Finding]) -> list[Finding]:
    order = list(RANKS)
    return sorted(findings, key=lambda each: order.index(each.rank))


def finding_text(finding: Finding) -> str:
    """指摘 1 件の本文。"""
    rank = RANKS[finding.rank]
    parts = [
        f'{rank.icon} **{rank.name}** ・ {rank.when}',
        f'**{finding.title}**',
        finding.detail,
        f'**直し方**\n\n{finding.fix}',
    ]
    if finding.viewpoints:
        parts.append(f'観点: {"、".join(finding.viewpoints)}')
    return '\n\n'.join(parts)


def code(text: str) -> str:
    """文字をそのまま見せる。名前に改行や記号があっても、見出しや通知にならないようにする。"""
    text = ' '.join(text.split())
    fence = '`' * (max(map(len, re.findall('`+', text)), default=0) + 1)
    space = ' ' if '`' in text else ''
    return f'{fence}{space}{text}{space}{fence}'


def location(finding: Finding, pull: PullRequest) -> str:
    """指摘の場所へのリンク。"""
    if finding.path is None:
        return '全体'
    shown = code(finding.path if finding.line is None else f'{finding.path}:{finding.line}')
    # 消した行は、変更後のファイルにはない
    if finding.side == 'LEFT':
        return f'{shown}（変更前）'
    anchor = '' if finding.line is None else f'#L{finding.line}'
    return f'[{shown}]({pull.repository_url}/blob/{pull.head}/{quote(finding.path)}{anchor})'


def summary_text(review: Review, outside: Sequence[Finding], pull: PullRequest) -> str:
    """まとめの本文。"""
    result = verdict(review)
    heading = {
        LGTM: '## LGTM 👍\n\nマージできる品質です。',
        FIX_FIRST: '## マージの前に対応が必要です',
        UNDECIDED: '## マージしてよいか、まだ判断できません',
    }[result]
    # あとから足されたコミットは見ていないことが、読む人に分かるようにする
    parts = [MARK, heading, f'見たコミット: `{pull.head[:7]}`', review.summary]

    counts = Counter(each.rank for each in review.findings)
    if counts:
        rows = [
            f'| {rank.icon} {rank.name} | {counts[key]} | {rank.when} |'
            for key, rank in RANKS.items()
            if counts[key]
        ]
        parts.append('\n'.join(['| ランク | 件数 | 対応の目安 |', '|---|---|---|', *rows]))
    else:
        parts.append('指摘はありません。')

    if review.undecided:
        parts.append('### 確かめられなかったこと\n\n' + '\n'.join(f'- {each}' for each in review.undecided))
    carried = [each for each in by_rank(review.findings) if each.posted]
    if carried:
        rows = [
            f'- {RANKS[each.rank].icon} {each.title}（{location(each, pull)}）'
            + (f' 観点: {"、".join(each.viewpoints)}' if each.viewpoints else '')
            for each in carried
        ]
        parts.append('### 前のレビューから残っている指摘\n\n' + '\n'.join(rows))
    if outside:
        parts.append('### 差分の外の指摘')
        parts += [f'{location(each, pull)}\n\n{finding_text(each)}' for each in by_rank(outside)]
    parts.append(f'<details>\n<summary>見た範囲</summary>\n\n{review.scope}\n\n</details>')
    return '\n\n'.join(parts)


@dataclass(frozen=True)
class Post:
    """投稿する内容。"""

    verdict: str
    body: str
    comments: tuple[Mapping[str, Any], ...]
    outside: int
    carried: int


def build_post(review: Review, pull: PullRequest, patches: Mapping[str, str]) -> Post:
    """指摘を、行へのコメントと、まとめに振り分ける。"""
    lines = {path: commentable_lines(patch) for path, patch in patches.items()}
    comments, outside = [], []
    for each in by_rank([each for each in review.findings if not each.posted]):
        if each.path in lines and each.line in lines[each.path][each.side]:
            comments.append(
                {
                    'path': each.path,
                    'line': each.line,
                    'side': each.side,
                    'body': f'{finding_text(each)}\n\n{MARK}',
                }
            )
        else:
            outside.append(each)
    return Post(
        verdict=verdict(review),
        body=summary_text(review, outside, pull),
        comments=tuple(comments),
        outside=len(outside),
        carried=sum(each.posted for each in review.findings),
    )


# ---- GitHub とやり取りする ----


class GitHub:
    """gh を通した GitHub への接続。"""

    def run(self, *args: str, send: Optional[str] = None) -> Any:
        try:
            done = subprocess.run(
                ['gh', *args],
                input=send or '',
                capture_output=True,
                encoding='utf-8',
                check=False,
                # 色の記号が混ざると、JSON として読めない
                env={**os.environ, 'GH_FORCE_TTY': '', 'CLICOLOR_FORCE': '0', 'NO_COLOR': '1'},
            )
        except FileNotFoundError as error:
            raise PostError('gh が見つからない') from error
        if done.returncode != 0:
            detail = ' '.join(f'{done.stderr} {done.stdout}'.split())
            raise PostError(f'GitHub に断られた（{detail}）')
        return json.loads(done.stdout)

    def pages(self, pull: PullRequest, name: str) -> list[Any]:
        """何ページにも分かれた一覧を、つなげて返す。"""
        listed = self.run(
            'api', '--hostname', pull.host, '--paginate', '--slurp', f'{pull.api}/{name}?per_page=100'
        )
        return [each for page in listed for each in page]

    def pull_request(self, number: int) -> PullRequest:
        data = self.run('pr', 'view', str(number), '--json', 'number,url,headRefOid,state')
        return PullRequest(data['number'], data['url'], data['headRefOid'], data['state'])

    def patches(self, pull: PullRequest) -> dict[str, str]:
        """ファイルごとの差分。大きすぎる物と画像などには、差分が付いてこない。"""
        return {each['filename']: each.get('patch') or '' for each in self.pages(pull, 'files')}

    def own_reviews(self, pull: PullRequest) -> dict[int, str]:
        """今のコミットに、自分がこの道具で投稿したもの。番号とアドレス。

        印はだれでも書けるので、書いた人も確かめる。
        """
        me = self.run('api', '--hostname', pull.host, 'user')['login']
        return {
            each['id']: str(each.get('html_url'))
            for each in self.pages(pull, 'reviews')
            if (each.get('user') or {}).get('login') == me
            and each.get('commit_id') == pull.head
            and MARK in (each.get('body') or '')
        }

    def send(self, pull: PullRequest, payload: Mapping[str, Any]) -> str:
        """投稿して、そのアドレスを返す。"""
        done = self.run(
            'api', '--hostname', pull.host, '--method', 'POST', f'{pull.api}/reviews', '--input', '-',
            send=json.dumps(payload),
        )
        return str(done['html_url'])


def send_once(
    github: GitHub, pull: PullRequest, payload: Mapping[str, Any], before: Mapping[int, str]
) -> str:
    """1 回だけ投稿し、そのアドレスを返す。

    GitHub は、受け付けたのに失敗と返すことがある。もう一度送ると二重になるので、
    送り直さずに、投稿が増えたかを見に行く。
    """
    try:
        return github.send(pull, payload)
    except PostError as error:
        # 4xx は、内容を見て断られたとき。投稿はされていない
        if re.search(r'HTTP 4\d\d', str(error)):
            raise
        for wait in WAITS:
            time.sleep(wait)
            try:
                found = github.own_reviews(pull)
            except PostError:
                # 確認も失敗することがある。次の回でもう一度見る
                found = None
                continue
            added = [url for key, url in found.items() if key not in before]
            if added:
                return added[0]
        state = '投稿されたか分からない' if found is None else '投稿は見つからない'
        raise PostError(
            f'{error}。{state}。少し待ってプルリクエストを見て、なければやり直す'
        ) from error


def post_review(
    github: GitHub, number: int, review: Review, *, dry_run: bool = False, again: bool = False
) -> list[str]:
    """投稿し、結果を行ごとに返す。"""
    pull = github.pull_request(number)
    if pull.state != 'OPEN':
        raise PostError(f'プルリクエスト {number} は開いていない（{pull.state}）')
    if pull.head != review.head:
        raise PostError(
            f'レビューしたコミット {review.head[:7]} が、今の先頭 {pull.head[:7]} と違う。'
            '新しい差分を見てから投稿する'
        )
    before = github.own_reviews(pull)
    if before and not again:
        raise PostError(f'コミット {pull.head[:7]} には、もう投稿してある。重ねるなら --again を付ける')

    post = build_post(review, pull, github.patches(pull))
    payload = {
        'commit_id': pull.head,
        # 承認や差し戻しは、人が決める。自分のプルリクエストには、どちらも付けられない
        'event': 'COMMENT',
        'body': post.body,
        'comments': list(post.comments),
    }
    lines = [
        f'verdict={post.verdict}',
        f'inline={len(post.comments)}',
        f'outside={post.outside}',
        f'carried={post.carried}',
    ]
    if dry_run:
        return [*lines, json.dumps(payload, ensure_ascii=False, indent=2)]
    return [*lines, f'url={send_once(github, pull, payload, before)}']


def main(argv: Optional[Sequence[str]] = None) -> int:
    parser = argparse.ArgumentParser(description='レビューの結果をプルリクエストに投稿する')
    parser.add_argument('number', type=int, help='プルリクエストの番号')
    parser.add_argument('file', type=Path, help='結果の JSON')
    parser.add_argument('--dry-run', action='store_true', help='投稿せずに、送る内容を出す')
    parser.add_argument('--again', action='store_true', help='同じコミットに、もう一度投稿する')
    options = parser.parse_args(argv)
    try:
        try:
            text = options.file.read_text(encoding='utf-8')
        except (OSError, UnicodeDecodeError) as error:
            raise PostError(f'{options.file} を読めない（{error}）') from error
        lines = post_review(
            GitHub(), options.number, parse_review(text), dry_run=options.dry_run, again=options.again
        )
    except PostError as error:
        print(f'error={error}')
        return 1
    print('\n'.join(lines))
    return 0


if __name__ == '__main__':
    # 端末の設定によらず、日本語をそのまま出す
    sys.stdout.reconfigure(encoding='utf-8')
    sys.exit(main())
