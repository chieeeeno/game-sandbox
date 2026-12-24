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
from typing import Any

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
        return {'head': HEAD, 'summary': 'まとめ', 'findings': [], 'scope': '範囲', **changes}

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

    def test_rejects(self) -> None:
        for data, message in (
            ([], 'いちばん外側'),
            (self.data(head=''), 'head に文章がない'),
            (self.data(findings=None), 'findings は並び'),
            (self.data(findings=['x']), '指摘 1: 項目の集まり'),
            (self.data(undecided='x'), 'undecided は、文章の並び'),
            (self.data(result='x'), '知らない項目 result'),
            (self.one(rank='高'), '指摘 1: rank は critical / high / medium / low'),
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


# 呼ばれ方を記録し、決まった答えを返す gh。answers.json に、引数の一部と答えを書いておく
FAKE_GH = """#!{python}
import json, pathlib, sys
here = pathlib.Path(__file__).parent
args = ' '.join(sys.argv[1:])
sent = sys.stdin.read()
with open(here / 'calls.jsonl', 'a', encoding='utf-8') as calls:
    calls.write(json.dumps([args, sent]) + '\\n')
for part, answer in json.loads((here / 'answers.json').read_text(encoding='utf-8')):
    if part in args:
        if isinstance(answer, str):
            sys.exit(answer)
        print(json.dumps(answer))
        break
else:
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
        self.posted: Any = {'html_url': f'{PULL.url}#review-1'}
        self.result: Any = {
            'head': HEAD,
            'summary': 'まとめ',
            'scope': '範囲',
            'findings': [
                {'rank': 'high', 'title': '題 1', 'detail': 'd', 'fix': 'f', 'path': 'src/a.js', 'line': 3},
                {'rank': 'low', 'title': '題 2', 'detail': 'd', 'fix': 'f', 'path': 'logo.png', 'line': 1},
            ],
        }

    def call(self, *options: str) -> tuple[int, str]:
        answers = [
            ['pr view 7', self.pull],
            ['--method POST', self.posted],
            ['pulls/7/files', self.files],
            ['pulls/7/reviews', self.reviews],
        ]
        (self.root / 'answers.json').write_text(json.dumps(answers), encoding='utf-8')
        (self.root / 'calls.jsonl').write_text('', encoding='utf-8')
        file = self.root / 'result.json'
        file.write_text(json.dumps(self.result), encoding='utf-8')
        done = subprocess.run(
            [sys.executable, str(SCRIPT), '7', str(file), *options],
            env={**os.environ, 'PATH': f'{self.root}{os.pathsep}{os.environ["PATH"]}', 'LC_ALL': 'C'},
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
        self.assertIn('"path": "src/a.js"', output)
        self.assertIn('題 2', output)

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
        self.reviews = [[{'commit_id': HEAD, 'body': f'{MARK}\n\nLGTM'}]]
        self.assert_stops('もう投稿してある')
        self.assertEqual(self.sent(), [])
        self.assertEqual(self.call('--again')[0], 0)
        self.assertEqual(len(self.sent()), 1)

    def test_other_reviews_do_not_stop(self) -> None:
        self.reviews = [
            [{'commit_id': 'b' * 40, 'body': MARK}, {'commit_id': HEAD, 'body': None}],
            [{'commit_id': HEAD, 'body': '人が書いた感想'}],
        ]
        self.assertEqual(self.call()[0], 0)
        self.assertEqual(len(self.sent()), 1)

    def test_tells_why_github_refused(self) -> None:
        self.posted = 'HTTP 422: line must be part of the diff'
        self.assert_stops('GitHub に断られた（HTTP 422: line must be part of the diff）')

    def test_stops_before_connecting_when_result_is_wrong(self) -> None:
        self.result['findings'][0]['rank'] = '高'
        self.assert_stops('指摘 1: rank')
        self.assertEqual((self.root / 'calls.jsonl').read_text(encoding='utf-8'), '')


if __name__ == '__main__':
    unittest.main()
