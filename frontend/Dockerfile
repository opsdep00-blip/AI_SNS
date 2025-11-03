# Next.js フロントエンド用 Dockerfile
# Node.js 18のAlpine Linuxベースイメージを使用（軽量）
FROM node:18-alpine

# コンテナ内の作業ディレクトリを設定
WORKDIR /workspace/frontend

# package.jsonとpackage-lock.jsonをコピー
# 依存関係の変更がない場合、Docker層キャッシュが効く
COPY package*.json ./

# 依存関係をインストール
# npm install を使用（開発環境用）
RUN npm install

# アプリケーションのソースコードをコピー
COPY . .

# Next.jsの開発サーバーが使用するポート3000を公開
EXPOSE 3000

# 開発サーバーを起動
# npm run dev を使用してpackage.jsonに記載されたバージョンを使用
CMD ["npm", "run", "dev"]