# [Squoosh]!

[Squoosh] is an image compression web app that reduces image sizes through numerous formats.

# Privacy

Squoosh does not send your image to a server. All image compression processes locally.

However, Squoosh utilizes Google Analytics to collect the following:

- [Basic visitor data](https://support.google.com/analytics/answer/6004245?ref_topic=2919631).
- The before and after image size value.
- If Squoosh PWA, the type of Squoosh installation.
- If Squoosh PWA, the installation time and date.

# Developing

## macOS 批量压缩版

点击首页右上角的“选择目录批量压缩”，选择图片目录和另一个输出目录，选择输出格式后开始压缩。应用递归处理 JPG、PNG、WebP、AVIF、GIF、BMP，并在输出目录保留子目录结构。文件名会加 `_squoosh`；动画 GIF / WebP 只处理首帧。保持格式时，如果重新编码更大，就写入原文件内容。图片只在本机处理。

在 Apple Silicon Mac 上构建应用及 ZIP 安装包：

```sh
npm ci
npm run build:mac
```

构建结果位于 `dist/Squoosh Batch.app` 和 `dist/Squoosh-Batch-mac-arm64.zip`。此构建使用临时本地签名，未经过 Apple 公证。

## Chrome 应用（推荐，体积更小）

```sh
npm ci
npm run build:chrome
```

解压 `dist/Squoosh-Batch-Chrome.zip`，双击其中的 `launch.command`，在 Chrome 地址栏点击“安装 Squoosh Batch”。安装后可从 Chrome 应用列表打开。启动脚本只在首次安装或更新时提供本地页面，服务无请求 5 分钟后自动退出。网页和编解码资源会缓存在 Chrome 中；首次安装完成后，即使本地服务停止，也能离线批量压缩。如果清除了 Chrome 的站点数据，需要再运行一次启动脚本重新缓存。

To develop for Squoosh:

1. Clone the repository
1. To install node packages, run:
   ```sh
   npm install
   ```
1. Then build the app by running:
   ```sh
   npm run build
   ```
1. After building, start the development server by running:
   ```sh
   npm run dev
   ```

# Contributing

Squoosh is an open-source project that appreciates all community involvement. To contribute to the project, follow the [contribute guide](/CONTRIBUTING.md).

[squoosh]: https://squoosh.app
