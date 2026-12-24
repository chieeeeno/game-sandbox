"""post_review.py のテスト。

GitHub には接続しない。通しの確認では、決まった答えを返す偽物の gh を使う。

実行: python3 -m unittest discover -s .agents/skills/review-pr/scripts
"""

from __future__ import annotations

import json
import os
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from typing import Any, Optional
from unittest import mock

import post_review
from post_review import FIX_FIRST, LGTM, MARK, UNDECIDED, Finding, PostError, PullRequest, Review

SCRIPT = Path(post_review.__file__)
HEAD = 'a' * 40
PULL = PullRequest(7, 'https://github.com/me/shop/pull/7', HEAD, 'OPEN')

# 変更後の 1〜4 行目と 20〜21 行目、変更前の 1〜3 行目と 19〜20 行目が出ている差分
PATCH = """@@ -1,3 +1,4 @@ function a() {
 one
-two
+TWO
+added
 three
@@ -19,2 +20,2 @@
-old
+new
 last
\\ No newline at end of file"""


def finding(rank: str = 'high', **changes: Any) -> Finding:
    values: dict[str, Any] = {
        'rank': rank,
        'title': f'{rank} の問題',
        'detail': '空の注文で止まる。',
        'fix': '先に件数を見る。',
        'path': 'src/a.js',
        'line': 2,
        **changes,
    }
    return Finding(**values)


def review(*findings: Finding, undecided: tuple[str, ...] = ()) -> Review:
    return Review(HEAD, 'クーポンの計算を見た。', findings, undecided, '6 つの観点すべて')


class CommentableLinesTest(unittest.TestCase):
    """コメントを付けられる行。"""

    def test_lines_of_each_side(self) -> None:
        lines = post_review.commentable_lines(PATCH)
        self.assertEqual(lines['RIGHT'], {1, 2, 3, 4, 20, 21})
        self.assertEqual(lines['LEFT'], {1, 2, 3, 19, 20})

    def test_new_file_with_one_line(self) -> None:
        self.assertEqual(
            post_review.commentable_lines('@@ -0,0 +1 @@\n+only'), {'LEFT': set(), 'RIGHT': {1}}
        )

    def test_changed_text_that_looks_like_header(self) -> None:
        patch = '@@ -1,2 +1,2 @@\n--- a\n+++ b\n same'
        self.assertEqual(
            post_review.commentable_lines(patch), {'LEFT': {1, 2}, 'RIGHT': {1, 2}}
        )

    def test_no_patch(self) -> None:
        self.assertEqual(post_review.commentable_lines(''), {'LEFT': set(), 'RIGHT': set()})


class VerdictTest(unittest.TestCase):
    """取り込んでよいかの判定。"""

    def test_no_findings(self) -> None:
        self.assertEqual(post_review.verdict(review()), LGTM)

    def test_rank_decides(self) -> None:
        for rank, expected in (
            ('critical', FIX_FIRST),
            ('high', FIX_FIRST),
            ('medium', LGTM),
            ('low', LGTM),
        ):
            with self.subTest(rank=rank):
                self.assertEqual(post_review.verdict(review(finding(rank))), expected)

    def test_one_blocker_among_others(self) -> None:
        self.assertEqual(post_review.verdict(review(finding('low'), finding('high'))), FIX_FIRST)

    def test_remaining_finding_still_blocks(self) -> None:
        self.assertEqual(post_review.verdict(review(finding('high', posted=True))), FIX_FIRST)

    def test_undecided(self) -> None:
        self.assertEqual(post_review.verdict(review(undecided=('本番の設定',))), UNDECIDED)
        self.assertEqual(
            post_review.verdict(review(finding('critical'), undecided=('本番の設定',))), FIX_FIRST
        )


class BuildPostTest(unittest.TestCase):
    """行へのコメントと、まとめへの振り分け。"""

    def build(self, *findings: Finding, undecided: tuple[str, ...] = ()) -> post_review.Post:
        return post_review.build_post(review(*findings, undecided=undecided), PULL, {'src/a.js': PATCH})

    def test_inline_comment(self) -> None:
        post = self.build(finding('critical', viewpoints=('互換性', 'テストの質')))
        self.assertEqual(len(post.comments), 1)
        comment = post.comments[0]
        self.assertEqual((comment['path'], comment['line'], comment['side']), ('src/a.js', 2, 'RIGHT'))
        self.assertEqual(
            comment['body'],
            '🔴 **Critical** ・ すぐに対応（マージ不可）\n\n'
            '**critical の問題**\n\n'
            '空の注文で止まる。\n\n'
            '**直し方**\n\n先に件数を見る。\n\n'
            '観点: 互換性、テストの質\n\n'
            f'{MARK}',
        )
        self.assertEqual(post.outside, 0)
        self.assertNotIn('差分の外の指摘', post.body)

    def test_each_rank_tells_when_to_fix(self) -> None:
        for rank, name, when in (
            ('critical', 'Critical', 'すぐに対応'),
            ('high', 'High', 'マージ前に対応'),
            ('medium', 'Medium', '後日の対応でよい'),
            ('low', 'Low', '対応は任意'),
        ):
            with self.subTest(rank=rank):
                post = self.build(finding(rank))
                self.assertIn(f'**{name}** ・ {when}', post.comments[0]['body'])
                self.assertRegex(post.body, rf'\| \S+ {name} \| 1 \| {when}')

    def test_comment_on_deleted_line(self) -> None:
        self.assertEqual(self.build(finding(line=19, side='LEFT')).comments[0]['side'], 'LEFT')

    def test_outside_of_diff_goes_to_summary(self) -> None:
        """差分に出ていない行へのコメントは、GitHub が全体ごと断る。"""
        for changes, place in (
            ({'line': 10}, f'[`src/a.js:10`](https://github.com/me/shop/blob/{HEAD}/src/a.js#L10)'),
            ({'line': 19}, '`src/a.js:19`'),
            ({'line': None}, f'[`src/a.js`](https://github.com/me/shop/blob/{HEAD}/src/a.js)'),
            ({'path': 'src/ほか.js', 'line': 1}, '/src/%E3%81%BB%E3%81%8B.js#L1)'),
            ({'line': 4, 'side': 'LEFT'}, '`src/a.js:4`（変更前）'),
            ({'path': None, 'line': None}, '全体'),
        ):
            with self.subTest(changes=changes):
                post = self.build(finding(**changes))
                self.assertEqual((len(post.comments), post.outside), (0, 1))
                self.assertIn('### 差分の外の指摘', post.body)
                self.assertIn(place, post.body)
                self.assertIn('空の注文で止まる。', post.body)

    def test_posted_finding_is_not_commented_again(self) -> None:
        post = self.build(finding('high', posted=True), finding('low'))
        self.assertEqual((len(post.comments), post.outside, post.carried), (1, 0, 1))
        self.assertIn('### 前のレビューから残っている指摘', post.body)
        self.assertIn('high の問題', post.body)

    def test_only_posted_findings_are_listed_as_remaining(self) -> None:
        body = self.build(finding('high', posted=True, viewpoints=('互換性',)), finding('low')).body
        section = body.split('### 前のレビューから残っている指摘')[1].split('<details>')[0]
        self.assertIn('high の問題', section)
        self.assertIn('src/a.js:2', section)
        self.assertIn('観点: 互換性', section)
        self.assertNotIn('low の問題', section)
        self.assertNotIn('残っている指摘', self.build(finding('low')).body)

    def test_counts_each_rank(self) -> None:
        body = self.build(
            finding('medium'), finding('medium'), finding('low'), finding('high', posted=True)
        ).body
        for name, count in (('High', 1), ('Medium', 2), ('Low', 1)):
            self.assertRegex(body, rf'\| \S+ {name} \| {count} \|')
        self.assertNotIn('Critical', body)

    def test_undecided_is_shown_even_when_blocked(self) -> None:
        self.assertIn('- 本番の設定', self.build(finding('high'), undecided=('本番の設定',)).body)

    def test_summary_tells_which_commit_was_seen(self) -> None:
        self.assertIn('見たコミット: `aaaaaaa`', self.build().body)

    def test_file_name_cannot_add_text_to_summary(self) -> None:
        body = self.build(finding(path='a`\n## LGTM\n@someone `b', line=1)).body
        self.assertNotIn('\n## LGTM', body)
        self.assertIn('[`` a` ## LGTM @someone `b:1 ``](', body)

    def test_heavier_comes_first(self) -> None:
        post = self.build(finding('low'), finding('critical'), finding('medium'))
        self.assertEqual(
            [each['body'].split('**')[1] for each in post.comments], ['Critical', 'Medium', 'Low']
        )

    def test_lgtm_summary(self) -> None:
        post = self.build()
        self.assertTrue(post.body.startswith(f'{MARK}\n\n## LGTM'))
        self.assertIn('指摘はありません。', post.body)
        self.assertIn('クーポンの計算を見た。', post.body)
        self.assertIn('6 つの観点すべて', post.body)

    def test_lgtm_with_things_for_later(self) -> None:
        body = self.build(finding('medium')).body
        self.assertIn('## LGTM', body)
        self.assertIn('| 🟡 Medium | 1 | 後日の対応でよい |', body)

    def test_no_lgtm_when_blocked_or_undecided(self) -> None:
        blocked = self.build(finding('high')).body
        undecided = self.build(undecided=('本番の設定',)).body
        self.assertNotIn('LGTM', blocked)
        self.assertIn('マージの前に対応が必要', blocked)
        self.assertNotIn('LGTM', undecided)
        self.assertIn('- 本番の設定', undecided)


class ParseReviewTest(unittest.TestCase):
    """結果の JSON。"""

    def data(self, **changes: Any) -> dict[str, Any]:
        return {
            'head': HEAD, 'summary': 'まとめ', 'findings': [], 'undecided': [], 'scope': '範囲', **changes
        }

    def one(self, **changes: Any) -> dict[str, Any]:
        values = {'rank': 'high', 'title': '題', 'detail': '詳細', 'fix': '直し方', **changes}
        return self.data(findings=[values])

    def parse(self, data: Any) -> Review:
        return post_review.parse_review(json.dumps(data))

    def test_minimum(self) -> None:
        self.assertEqual(self.parse(self.data()), Review(HEAD, 'まとめ', (), (), '範囲'))

    def test_full_finding(self) -> None:
        parsed = self.parse(
            self.one(title=' 2 行の\n題 ', path='a.js', line=3, side='LEFT', viewpoints=['規約'], posted=True)
        )
        self.assertEqual(
            parsed.findings,
            (Finding('high', '2 行の 題', '詳細', '直し方', 'a.js', 3, 'LEFT', ('規約',), True),),
        )

    def test_undecided_is_read(self) -> None:
        parsed = self.parse(self.data(undecided=[' 本番の設定 ', '速さ']))
        self.assertEqual(parsed.undecided, ('本番の設定', '速さ'))

    def test_undecided_must_be_written(self) -> None:
        data = self.data()
        del data['undecided']
        with self.assertRaisesRegex(PostError, 'undecided がない'):
            self.parse(data)

    def test_place_can_be_left_out(self) -> None:
        self.assertEqual(self.parse(self.one()).findings[0].path, None)
        only_path = self.parse(self.one(path='a.js')).findings[0]
        self.assertEqual((only_path.path, only_path.line), ('a.js', None))

    def test_rejects(self) -> None:
        for data, message in (
            ([], 'いちばん外側'),
            (self.data(head=''), 'head は、コミットの 40 文字'),
            (self.data(head='a' * 7), 'head は、コミットの 40 文字'),
            (self.data(findings=None), 'findings は並び'),
            (self.data(findings=['x']), '指摘 1: 項目の集まり'),
            (self.data(undecided='x'), 'undecided は、文章の並び'),
            (self.data(result='x'), '知らない項目 result'),
            (self.one(rank='高'), '指摘 1: rank は critical / high / medium / low'),
            (self.one(rank=['high']), '指摘 1: rank は critical / high / medium / low'),
            (self.one(side=['LEFT']), 'side は RIGHT か LEFT'),
            (self.one(severity='high'), '指摘 1: 知らない項目 severity'),
            (self.one(fix=' '), '指摘 1: fix に文章がない'),
            (self.one(path='/tmp/a.js'), 'path は、リポジトリの直下から'),
            (self.one(path='a.js', line=0), 'line は 1 以上'),
            (self.one(path='a.js', line=True), 'line は 1 以上'),
            (self.one(path='a.js', line='3'), 'line は 1 以上'),
            (self.one(line=3), 'line があるのに path がない'),
            (self.one(side='right'), 'side は RIGHT か LEFT'),
            (self.one(posted='yes'), 'posted は true か false'),
        ):
            with self.subTest(message=message, data=data):
                with self.assertRaises(PostError) as caught:
                    self.parse(data)
                self.assertIn(message, str(caught.exception))

    def test_all_problems_are_listed_at_once(self) -> None:
        with self.assertRaises(PostError) as caught:
            self.parse(self.data(summary='', findings=[{}]))
        for part in ('summary', '指摘 1: rank', '指摘 1: title', '指摘 1: detail', '指摘 1: fix'):
            self.assertIn(part, str(caught.exception))

    def test_broken_json(self) -> None:
        with self.assertRaisesRegex(PostError, 'JSON として読めない'):
            post_review.parse_review('{')


class SendTest(unittest.TestCase):
    """投稿の返事が乱れたときの扱い。GitHub は、受け付けたのに失敗と返すことがある。"""

    URL = f'{PULL.url}#review-1'

    def post(
        self, error: str, listed: list[Optional[list[Any]]], again: bool = False
    ) -> tuple[Any, 'FakeGitHub']:
        """投稿すると error になる GitHub に投稿する。listed は、一覧を見るたびの答えで、None なら失敗。"""
        github = FakeGitHub(error, listed)
        with mock.patch.object(post_review.time, 'sleep') as self.sleep:
            try:
                return post_review.post_review(github, 7, review(), again=again), github
            except PostError as caught:
                return str(caught), github

    def mine(self, number: int = 1, commit: str = HEAD, login: str = 'me') -> dict[str, Any]:
        return {
            'id': number, 'commit_id': commit, 'body': MARK, 'user': {'login': login}, 'html_url': self.URL
        }

    def test_error_but_posted(self) -> None:
        result, github = self.post('HTTP 502', [[], [self.mine()]])
        self.assertEqual(result[-1], f'url={self.URL}')
        self.assertEqual(github.sent, 1)

    def test_posted_review_appears_late(self) -> None:
        result, github = self.post('HTTP 502', [[], [], [self.mine()]])
        self.assertEqual(result[-1], f'url={self.URL}')
        self.assertEqual(github.sent, 1)

    def test_error_and_not_posted(self) -> None:
        result, github = self.post('HTTP 502', [[]])
        self.assertIn('HTTP 502', result)
        self.assertIn('投稿は見つからない', result)
        self.assertEqual(github.sent, 1)
        self.assertEqual([call.args[0] for call in self.sleep.call_args_list], [0, 3, 6])

    def test_checking_also_fails_for_a_while(self) -> None:
        result, github = self.post('HTTP 502', [[], None, [self.mine()]])
        self.assertEqual(result[-1], f'url={self.URL}')
        self.assertEqual(github.sent, 1)

    def test_cannot_tell_when_last_check_fails(self) -> None:
        for listed in ([[], None], [[], [], [], None]):
            with self.subTest(listed=listed):
                result, github = self.post('HTTP 502', listed)
                self.assertIn('投稿されたか分からない', result)
                self.assertEqual((github.sent, github.looked), (1, 4))

    def test_earlier_review_is_not_mistaken(self) -> None:
        result, _ = self.post('HTTP 502', [[self.mine()]], again=True)
        self.assertIn('投稿は見つからない', result)

    def test_review_by_others_is_not_mistaken(self) -> None:
        result, _ = self.post('HTTP 502', [[], [self.mine(login='stranger')]])
        self.assertIn('投稿は見つからない', result)

    def test_refused_request_is_not_searched(self) -> None:
        result, github = self.post('HTTP 422', [[], [self.mine()]])
        self.assertIn('HTTP 422', result)
        self.assertEqual(github.looked, 1)


class FakeGitHub(post_review.GitHub):
    """投稿だけが失敗する GitHub。"""

    def __init__(self, error: str, listed: list[Optional[list[Any]]]) -> None:
        self.error, self.listed = error, listed
        self.sent = self.looked = 0

    def run(self, *args: str, send: Optional[str] = None) -> Any:
        if args[:2] == ('pr', 'view'):
            return {'number': 7, 'url': PULL.url, 'headRefOid': HEAD, 'state': 'OPEN'}
        if 'POST' in args:
            self.sent += 1
            raise PostError(f'GitHub に断られた（gh: {self.error}）')
        if args[-1] == 'user':
            return {'login': 'me'}
        if '/files' in args[-1]:
            return [[]]
        self.looked += 1
        answer = self.listed[min(self.looked, len(self.listed)) - 1]
        if answer is None:
            raise PostError('GitHub に断られた（gh: HTTP 503）')
        return [answer]


# 呼ばれ方を記録し、決まった答えを返す gh。answers.json に、引数の全文と答えを書いておく。
# 本物と同じく、断られた理由は標準出力に、短い説明は標準エラーに出す
FAKE_GH = """#!{python}
import json, os, pathlib, sys
here = pathlib.Path(__file__).parent
args = ' '.join(sys.argv[1:])
sent = sys.stdin.buffer.read().decode('utf-8')
with open(here / 'calls.jsonl', 'a', encoding='utf-8') as calls:
    calls.write(json.dumps([args, sent]) + '\\n')
for expected, answer in json.loads((here / 'answers.json').read_text(encoding='utf-8')):
    if expected == args:
        text = answer if isinstance(answer, str) else json.dumps(answer, ensure_ascii=False)
        if os.environ.get('CLICOLOR_FORCE', '0') != '0' or os.environ.get('GH_FORCE_TTY'):
            text = '\\x1b[1m' + text
        sys.stdout.buffer.write(text.encode('utf-8'))
        sys.exit('gh: Unprocessable Entity (HTTP 422)' if isinstance(answer, str) else 0)
sys.exit('unexpected: ' + args)
"""


class CommandTest(unittest.TestCase):
    """コマンドとして呼んだときの、GitHub とのやり取りと出力。"""

    def setUp(self) -> None:
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.root = Path(folder.name)
        fake = self.root / 'gh'
        fake.write_text(FAKE_GH.format(python=sys.executable), encoding='utf-8')
        fake.chmod(0o755)
        self.pull = {'number': 7, 'url': PULL.url, 'headRefOid': HEAD, 'state': 'OPEN'}
        # 一覧は、2 ページに分かれて返ってくる
        self.files: Any = [[{'filename': 'logo.png'}], [{'filename': 'src/a.js', 'patch': PATCH}]]
        self.reviews: Any = [[]]
        self.environment: dict[str, str] = {}
        self.posted: Any = {'html_url': f'{PULL.url}#review-1'}
        self.result: Any = {
            'head': HEAD,
            'summary': 'まとめ',
            'scope': '範囲',
            'undecided': [],
            'findings': [
                {'rank': 'high', 'title': '題 1', 'detail': 'd', 'fix': 'f', 'path': 'src/a.js', 'line': 3},
                {'rank': 'low', 'title': '題 2', 'detail': 'd', 'fix': 'f', 'path': 'logo.png', 'line': 1},
            ],
        }

    def call(self, *options: str) -> tuple[int, str]:
        api, pull = 'api --hostname github.com', 'repos/me/shop/pulls/7'
        answers = [
            ['pr view 7 --json number,url,headRefOid,state', self.pull],
            ['api --hostname github.com user', {'login': 'me', 'name': '持ち主'}],
            [f'{api} --method POST {pull}/reviews --input -', self.posted],
            [f'{api} --paginate --slurp {pull}/files?per_page=100', self.files],
            [f'{api} --paginate --slurp {pull}/reviews?per_page=100', self.reviews],
        ]
        (self.root / 'answers.json').write_text(json.dumps(answers), encoding='utf-8')
        (self.root / 'calls.jsonl').write_text('', encoding='utf-8')
        file = self.root / 'result.json'
        file.write_text(json.dumps(self.result, ensure_ascii=False), encoding='utf-8')
        done = subprocess.run(
            [sys.executable, str(SCRIPT), '7', str(file), *options],
            # 日本語を扱わない端末でも動くことも確かめる
            env={
                **os.environ,
                'PATH': f'{self.root}{os.pathsep}{os.environ["PATH"]}',
                'LC_ALL': 'C',
                'PYTHONUTF8': '0',
                'PYTHONCOERCECLOCALE': '0',
                **self.environment,
            },
            capture_output=True,
            encoding='utf-8',
            check=False,
        )
        self.assertEqual(done.stderr, '')
        return done.returncode, done.stdout

    def sent(self) -> list[Any]:
        """投稿のために送った内容。"""
        calls = (self.root / 'calls.jsonl').read_text(encoding='utf-8').splitlines()
        return [json.loads(body) for args, body in map(json.loads, calls) if '--method POST' in args]

    def test_posts_once_with_everything(self) -> None:
        code, output = self.call()
        self.assertEqual(code, 0)
        self.assertEqual(
            output.splitlines(),
            ['verdict=要対応', 'inline=1', 'outside=1', 'carried=0', f'url={PULL.url}#review-1'],
        )
        (payload,) = self.sent()
        self.assertEqual((payload['commit_id'], payload['event']), (HEAD, 'COMMENT'))
        self.assertEqual([each['line'] for each in payload['comments']], [3])
        self.assertIn('題 2', payload['body'])
        calls = (self.root / 'calls.jsonl').read_text(encoding='utf-8')
        self.assertIn('--hostname github.com --method POST repos/me/shop/pulls/7/reviews', calls)

    def test_lgtm(self) -> None:
        self.result['findings'] = []
        code, output = self.call()
        self.assertEqual((code, output.splitlines()[0]), (0, 'verdict=LGTM'))
        (payload,) = self.sent()
        self.assertEqual(payload['comments'], [])
        self.assertIn('## LGTM', payload['body'])
        self.assertEqual(payload['event'], 'COMMENT')

    def test_dry_run_sends_nothing(self) -> None:
        code, output = self.call('--dry-run')
        self.assertEqual(code, 0)
        self.assertEqual(self.sent(), [])
        lines = output.splitlines()
        self.assertEqual(lines[:4], ['verdict=要対応', 'inline=1', 'outside=1', 'carried=0'])
        self.call()
        self.assertEqual(json.loads('\n'.join(lines[4:])), self.sent()[0])

    def test_undecided_reaches_the_verdict(self) -> None:
        self.result.update(findings=[], undecided=['本番の設定'])
        code, output = self.call()
        self.assertEqual((code, output.splitlines()[0]), (0, 'verdict=判断できない'))
        self.assertNotIn('LGTM', self.sent()[0]['body'])
        self.assertIn('本番の設定', self.sent()[0]['body'])

    def test_forced_color_does_not_break_reading(self) -> None:
        for name in ('CLICOLOR_FORCE', 'GH_FORCE_TTY'):
            with self.subTest(name=name):
                self.environment = {name: '1'}
                self.assertEqual(self.call()[0], 0)

    def assert_stops(self, message: str, *options: str) -> None:
        code, output = self.call(*options)
        self.assertEqual(code, 1)
        self.assertTrue(output.startswith('error='), output)
        self.assertIn(message, output)

    def test_stops_when_new_commit_was_pushed(self) -> None:
        self.pull['headRefOid'] = 'b' * 40
        self.assert_stops('今の先頭 bbbbbbb と違う')
        self.assertEqual(self.sent(), [])

    def test_stops_when_closed(self) -> None:
        self.pull['state'] = 'MERGED'
        self.assert_stops('開いていない（MERGED）')
        self.assertEqual(self.sent(), [])

    def test_does_not_post_twice_to_same_commit(self) -> None:
        self.reviews = [[{'id': 1, 'commit_id': HEAD, 'body': f'{MARK}\n\nLGTM', 'user': {'login': 'me'}}]]
        self.assert_stops('もう投稿してある')
        self.assertEqual(self.sent(), [])
        self.assertEqual(self.call('--again')[0], 0)
        self.assertEqual(len(self.sent()), 1)

    def test_other_reviews_do_not_stop(self) -> None:
        self.reviews = [
            [
                {'id': 1, 'commit_id': 'b' * 40, 'body': MARK, 'user': {'login': 'me'}},
                {'id': 2, 'commit_id': HEAD, 'body': None, 'user': {'login': 'me'}},
            ],
            [
                {'id': 3, 'commit_id': HEAD, 'body': '人が書いた感想', 'user': {'login': 'me'}},
                # 印は、だれでも書ける
                {'id': 4, 'commit_id': HEAD, 'body': MARK, 'user': {'login': 'stranger'}},
                {'id': 5, 'commit_id': HEAD, 'body': MARK, 'user': None},
            ],
        ]
        self.assertEqual(self.call()[0], 0)
        self.assertEqual(len(self.sent()), 1)

    def test_tells_why_github_refused(self) -> None:
        self.posted = 'line must be part of the diff'
        self.assert_stops('line must be part of the diff')
        self.assertEqual(len(self.sent()), 1)

    def test_stops_when_file_is_missing(self) -> None:
        code = post_review.main  # 読めないファイルは、GitHub に接続する前に分かる
        with mock.patch('builtins.print') as shown:
            self.assertEqual(code(['7', str(self.root / 'none.json')]), 1)
        self.assertIn('を読めない', shown.call_args[0][0])

    def test_stops_when_gh_is_missing(self) -> None:
        with mock.patch.dict(os.environ, {'PATH': str(self.root / 'none')}):
            with self.assertRaisesRegex(PostError, 'gh が見つからない'):
                post_review.GitHub().run('api', 'user')

    def test_stops_before_connecting_when_result_is_wrong(self) -> None:
        self.result['findings'][0]['rank'] = '高'
        self.assert_stops('指摘 1: rank')
        self.assertEqual((self.root / 'calls.jsonl').read_text(encoding='utf-8'), '')


if __name__ == '__main__':
    unittest.main()
