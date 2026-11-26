# 个人网站项目

一个集博客和应用于一体的个人网站，使用 React + Vite 构建前端，Node.js（Express）构建后端服务，提供长短链接转换、在线私密消息、特殊计算器与文件传输等工具。文件传输使用 Cloudflare R2 存储，通过提取码分享，所有文件 24 小时后自动删除。

## 功能特性

- **首页**：网站介绍、关于本站、最新文章列表
- **应用中心**：各种实用工具的入口
  - **长短链接转换**：输入长链接生成短链接（或长码），基于布隆过滤器去重，写入 MySQL 并通过 Redis 缓存加速
  - **在线私密消息**：写下一条消息，生成 6 位提取码与二维码，可设有效期与一次性销毁（被读取一次后自动销毁）
  - **特殊计算器**：用于计算特殊数学公式
  - **文件传输**：上传本地文件（≤20MB）到 Cloudflare R2，生成 8 位提取码、分享链接与二维码；文件统一 24 小时后自动删除，下载前需确认文件来源可信

## 技术栈

### 前端（client）
- React 18 + TypeScript
- Vite 5
- Tailwind CSS 3
- React Router v6
- `qrcode.react` 生成二维码（在线私密消息、文件传输）

### 后端（server）
- Node.js + TypeScript
- Express 5（HTTP 接口）
- Cloudflare R2 + AWS S3 SDK（对象存储与预签名上传/下载 URL）
- MySQL（`mysql2/promise`，数据持久化）
- Redis（`redis` / `ioredis`，缓存与队列）
- BullMQ（长短链接异步落库队列）
- `bloom-filters`（短码去重，避免碰撞）
- `cluster`（按 CPU 核数启动多 worker）
- `dotenv`（环境变量）

## 快速开始

### 安装依赖

```bash
# 安装前端依赖
cd client
npm install

# 安装后端依赖
cd ../server
npm install

# 安装根目录依赖（concurrently，用于一键启动）
cd ..
npm install
```

### 配置环境变量

后端依赖以下环境变量（可在 `server/.env` 中配置，已通过 `dotenv/config` 加载）：

| 变量 | 说明 | 默认值 |
| --- | --- | --- |
| `PORT` | HTTP 服务端口 | `3001` |
| `MYSQL_HOST` | MySQL 主机 | `localhost` |
| `MYSQL_PORT` | MySQL 端口 | `3306` |
| `MYSQL_USER` | MySQL 用户名 | `root` |
| `MYSQL_PASSWORD` | MySQL 密码 | `<PASSWORD>` |
| `MYSQL_DATABASE` | 数据库名 | `myweb_db` |
| `REDIS_HOST` | Redis 主机 | `localhost` |
| `REDIS_PORT` | Redis 端口 | `6379` |
| `REDIS_PASSWORD` | Redis 密码 | `<PASSWORD>` |
| `SHORT_LINK_BASE_URL` | 短链接拼接使用的站点域名 | `http://localhost:3001` |
| `R2_ACOUNT_ID` | Cloudflare 账户 ID（代码中当前使用此拼写） | 无，必填 |
| `R2_ACCESS_KEY_ID` | R2 API Token 的 Access Key ID | 无，必填 |
| `R2_SECRET_ACCESS_KEY` | R2 API Token 的 Secret Access Key | 无，必填 |
| `R2_BUCKET_NAME` | R2 存储桶名称 | 无，必填 |

数据库表结构见 `server/src/db/schema.sql`，首次运行请先执行该脚本建库建表。

文件传输还需在 R2 存储桶上配置 CORS：允许本站来源的 `PUT`、`GET`，并放行 `Content-Type` 请求头；上传与下载都使用有效期 5 分钟的签名 URL。

### 启动开发服务器

#### 方法一：分别启动

```bash
# 启动后端服务
cd server
npm run dev          # ts-node 直接运行

# 新开一个终端，启动前端开发服务器
cd client
npm run dev
```

#### 方法二：同时启动（根目录）

```bash
# 在项目根目录
npm run dev          # concurrently 同时拉起 server 与 client
```

### 构建生产版本

```bash
# 构建前端
cd client
npm run build

# 构建后端（输出到 dist/）
cd ../server
npm run build

# 运行后端生产版本
npm start
```

## 使用说明

打开应用中心页面（`/apps`）选择对应工具：

### 长短链接转换
1. 进入「长短链接转换」（`/apps/link`）
2. 粘贴需要缩短的长链接，可选自定义短码
3. 点击生成，得到形如 `https://<域名>/s/<code>` 的短链接
4. 访问该短链接会被 302 重定向到原始长链接（优先走 Redis 缓存）

### 在线私密消息
1. 进入「在线私密消息」（`/apps/online-message`）
2. 输入消息内容，拖动滑块设置有效期（5 分钟 ~ 7 天）
3. 可选「一次性消息」：对方读取后将自动销毁
4. 点击「生成提取码」，得到 6 位提取码与二维码
5. 把提取码或二维码分享给好友，好友打开 `/apps/online-message?code=<code>` 即可读取

### 文件传输
1. 进入「文件传输」（`/apps/file-transfer`）
2. 选择不超过 20MB 的本地文件，点击上传
3. 上传成功后获得 8 位提取码、分享链接与二维码
4. 把提取码或链接分享给好友，好友打开 `/apps/file-transfer?code=<code>` 查看文件信息
5. 好友勾选确认文件来源可信后，点击下载，获取 5 分钟有效的 R2 签名下载地址
6. 所有文件在上传 24 小时后自动删除，无需手动清理

> 上传成功后前端会主动通知服务端；若通知前页面意外关闭，领取方查询时服务端会按需检查 R2 对象是否存在并修正状态，不依赖定时轮询。

> 安全提示：本站不对文件内容做安全检测，文件可能包含恶意代码。请勿运行来源不明的程序或脚本，下载后建议先进行病毒扫描。

## 项目结构

```
personal_web/
├── client/                # 前端项目（React + Vite）
│   └── src/
│       ├── app/          # 路由 / 全局配置
│       ├── components/   # 通用组件（Navbar 等）
│       ├── features/     # 业务功能模块
│       │   ├── Apps/             # 应用中心
│       │   ├── FileTransfer/     # 文件传输（上传 / 提取码下载）
│       │   ├── Home/             # 首页
│       │   ├── OnlineMessage/    # 在线私密消息
│       │   ├── ShortLink/        # 长短链接转换
│       │   └── SpecialCalculator/# 特殊计算器
│       ├── hooks/        # 自定义 hooks
│       ├── services/     # 遗留 WebRTC / 信令代码（当前文件传输未使用）
│       └── types/        # TypeScript 类型定义
├── server/                # 后端服务（Express）
│   └── src/
│       ├── index.ts      # 服务入口（cluster + 共享 app 挂载到 httpServer）
│       ├── modules/      # 业务模块
│       │   ├── short-link/       # 长短链接 API
│       │   ├── online-message/   # 在线私密消息 API
│       │   └── file-transfer/    # 文件传输 API（含过期清理任务）
│       ├── service/r2.ts # R2 对象存储与签名 URL
│       ├── db/           # MySQL 连接与建表脚本（schema.sql）
│       ├── queue/        # BullMQ 队列与 Redis 客户端
│       ├── workers/      # 队列消费 worker
│       └── utils/        # 工具函数
└── README.md
```

## 注意事项

- 后端服务默认监听 `3001` 端口（受 `PORT` 环境变量控制），前端开发代理也指向该端口
- 前端开发服务器默认监听 `5173` 端口
- 后端以 `cluster` 模式按 CPU 核数启动多个 worker，共享同一个 Express `app` 处理 HTTP 请求
- 文件传输使用 Cloudflare R2 存储，服务端只保存提取码与文件元信息；上传/下载均使用 5 分钟有效的签名 URL，R2 桶需配置 CORS
- 文件统一 24 小时过期，过期记录与 R2 对象由一个 worker 每 30 分钟清理一次
- 下载页要求用户勾选确认文件来源可信；本站不提供文件内容安全检测
- 长短链接转换使用 Redis 缓存 + MySQL 持久化，依赖 Redis 与 MySQL 均可用；短码由布隆过滤器去重
- 在线私密消息的有效期与一次性销毁在服务端校验，提取码为 6 位十六进制

## 许可证

ISC
