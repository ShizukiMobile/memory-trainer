# 短期記憶トレーナー

短期記憶を鍛えるためのシンプルな Web アプリケーションです。  
外部フレームワークに依存せず、HTML / CSS / JavaScript のみで構成し、GitHub Pages での公開を前提としています。

## ディレクトリ構成

```text
memory-trainer/
├── .gitignore
├── .nojekyll
├── README.md
├── index.html
├── css/
│   └── style.css
└── js/
    └── app.js
```

## ローカルでの確認方法

ES Modules（`type="module"`）等を使用する場合や、本番環境（GitHub Pages）に近い状態で確認する場合は、簡易ローカルサーバーを起動して確認してください。

例（Python がインストールされている場合）:

```powershell
python -m http.server 8000
```

起動後、ブラウザで `http://localhost:8000` にアクセスします。

## 公開先

- GitHub Pages（`main` ブランチのルートディレクトリを公開対象とする想定）
