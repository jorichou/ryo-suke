# Ryosuke のポートフォリオ・ブログ

プロフィール、研究発表や制作物、AtCoder参加記などを掲載する個人サイトです。Astro 5 と Preact を使い、記事は Markdown または MDX で管理しています。[公開サイト](https://ryo-suke.org)

## ローカル開発

リポジトリのルートで実行します。パッケージ管理には `package.json` で指定している Bun 1.3.1 を使います。

```sh
bun install --frozen-lockfile
bun run dev
```

開発サーバーは既定で `http://localhost:4321` で開けます。

| コマンド          | 用途                                      |
| ----------------- | ----------------------------------------- |
| `bun run dev`     | 開発サーバーを起動する                    |
| `bun run build`   | 本番用の静的ファイルを `dist/` に生成する |
| `bun run preview` | ビルド済みのサイトをローカルで確認する    |

## 記事・作品・お知らせの追加

| コンテンツ     | 保存先               | テンプレート                             |
| -------------- | -------------------- | ---------------------------------------- |
| ブログ記事     | `src/content/posts/` | [post.mdx](src/templates/post.mdx)       |
| AtCoder参加記  | `src/content/posts/` | [atcoder.mdx](src/templates/atcoder.mdx) |
| 作品・研究発表 | `src/content/works/` | [work.mdx](src/templates/work.mdx)       |
| お知らせ       | `src/content/news/`  | [news.mdx](src/templates/news.mdx)       |

テンプレートを保存先にコピーし、冒頭の `title`、`pubDate`、`description` などを設定します。ブログ記事のカテゴリには `janre` を指定します。設定項目の定義は [src/content/config.ts](src/content/config.ts) にあります。

執筆中は `draft: true` にすると、開発サーバーで確認でき、本番ビルドでは公開ページや RSS から除外されます。公開する際は `draft: false` にします。公開済みのブログ記事・作品・お知らせは `/rss.xml` にまとまります。

記事画像は `public/images/` に置き、`image.url` には `/images/` から始まるパスを指定します。ブログ記事では、画像を省略すると記事タイトル入りの OGP 画像が生成されます。サイト内の画像を指定した場合は、その画像を使った正方形版も生成されます。MDX では `LinkCard` で外部リンクのカードを、`SlideViewer` で発表スライドを埋め込めます。数式には KaTeX を使っています。

## About ページの編集

### Favorites

[src/data/favorites.ts](src/data/favorites.ts) の `favorites` 配列に項目を追加します。画像は `public/images/` に置きます。

```ts
{
    title: 'カードのタイトル',
    image: '/images/favorites/example.jpg',
    description: 'カードの裏面に表示する紹介文。',
    // youtubeId: '動画の11文字のID',
},
```

YouTube 動画を紹介する場合は、`youtubeId` に動画 URL の `v` パラメータの値を指定します。動画はモーダルで再生され、閉じると停止します。

### 写真ギャラリー

写真を `public/images/galary/` に置き、[src/data/gallery.json](src/data/gallery.json) に画像ファイル名を `file` として登録します。`place` と `location` に撮影場所を記入し、`published: true` にすると表示されます。

## 主なディレクトリ

| パス                              | 内容                                                 |
| --------------------------------- | ---------------------------------------------------- |
| `src/pages/`                      | トップページ、ブログ一覧、記事詳細、RSS などのルート |
| `src/content/`                    | ブログ記事・作品・お知らせの本文とスキーマ           |
| `src/components/`・`src/layouts/` | 共通コンポーネントとページのレイアウト               |
| `src/data/`                       | Favorites と写真ギャラリーのデータ                   |
| `src/lib/ogp/`                    | ブログ記事の OGP 画像生成                            |
| `public/`                         | 画像や発表資料の PDF などの静的ファイル              |
