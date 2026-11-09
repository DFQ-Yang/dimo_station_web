# 个人网站项目

一个集博客和应用于一体的个人网站，使用 React + Vite 构建前端，Node.js（Express + WebSocket）构建后端服务，提供长短链接转换、在线私密消息、特殊计算器与 P2P 文件传输等工具。

## 功能特性

- **首页**：网站介绍、关于本站、最新文章列表
- **应用中心**：各种实用工具的入口
  - **长短链接转换**：输入长链接生成短链接（或长码），基于布隆过滤器去重，写入 MySQL 并通过 Redis 缓存加速
  - **在线私密消息**：写下一条消息，生成 6 位提取码与二维码，可设有效期与一次性销毁（被读取一次后自动销毁）
  - **特殊计算器**：用于计算特殊数学公式
  - **P2P 文件传输**：基于 WebRTC 的浏览器端对端文件传输工具，信令由 WebSocket 服务器中转，文件不经服务器

## 技术栈

### 前端（client）
- React 18 + TypeScript
- Vite 5
- Tailwind CSS 3
- React Router v6
- `qrcode.react` 生成二维码（在线私密消息）
- WebRTC（P2P 通信）

### 后端（server）
- Node.js + TypeScript
- Express 5（HTTP 接口）
- WebSocket（`ws` 库，P2P 信令）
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
| `PORT` | HTTP/WebSocket 服务端口 | `3301` |
| `MYSQL_HOST` | MySQL 主机 | `localhost` |
| `MYSQL_PORT` | MySQL 端口 | `3306` |
| `MYSQL_USER` | MySQL 用户名 | `root` |
| `MYSQL_PASSWORD` | MySQL 密码 | `<PASSWORD>` |
| `MYSQL_DATABASE` | 数据库名 | `codebuddy` |
| `REDIS_HOST` | Redis 主机 | `localhost` |
| `REDIS_PORT` | Redis 端口 | `6379` |
| `REDIS_PASSWORD` | Redis 密码 | `<PASSWORD>` |
| `SHORT_LINK_BASE_URL` | 短链接拼接使用的站点域名 | `http://localhost:3301` |

数据库表结构见 `server/src/db/schema.sql`，首次运行请先执行该脚本建库建表。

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

### P2P 文件传输
1. 进入「P2P 文件传输」（`/apps/p2p-transfer`）
2. 输入房间号（或点击「生成随机房间号」）
3. 让对方输入相同的房间号加入
4. 连接建立后，选择文件发送给对方
5. 对方会看到文件确认请求，可以选择接受或拒绝
6. 对方接受后，文件开始传输
7. 传输完成后，对方可以下载文件

## 项目结构

```
personal_web/
├── client/                # 前端项目（React + Vite）
│   └── src/
│       ├── app/          # 路由 / 全局配置
│       ├── components/   # 通用组件（Navbar 等）
│       ├── features/     # 业务功能模块
│       │   ├── Apps/             # 应用中心
│       │   ├── Home/             # 首页
│       │   ├── OnlineMessage/    # 在线私密消息
│       │   ├── P2PTransfer/      # P2P 文件传输
│       │   ├── ShortLink/        # 长短链接转换
│       │   └── SpecialCalculator/# 特殊计算器
│       ├── hooks/        # 自定义 hooks
│       ├── services/     # 业务服务（WebRTC、信令）
│       └── types/        # TypeScript 类型定义
├── server/                # 后端服务（Express + WebSocket）
│   └── src/
│       ├── index.ts      # 服务入口（cluster + 共享 app 挂载到 httpServer）
│       ├── modules/      # 业务模块
│       │   ├── short-link/       # 长短链接 API
│       │   ├── online-message/   # 在线私密消息 API
│       │   └── p2p-transfer/     # P2P 信令
│       ├── db/           # MySQL 连接与建表脚本（schema.sql）
│       ├── queue/        # BullMQ 队列与 Redis 客户端
│       ├── workers/      # 队列消费 worker
│       └── utils/        # 工具函数
└── README.md
```

## 注意事项

- 后端服务默认监听 `3301` 端口（受 `PORT` 环境变量控制）
- 前端开发服务器默认监听 `5173` 端口
- 后端以 `cluster` 模式按 CPU 核数启动多个 worker，共享同一个 Express `app` 统一处理 HTTP 请求，P2P 信令通过挂载在同一 `httpServer` 上的 WebSocket 处理
- 长短链接转换使用 Redis 缓存 + MySQL 持久化，依赖 Redis 与 MySQL 均可用；短码由布隆过滤器去重
- P2P 文件传输使用公共 STUN 服务器（`stun:stun.l.google.com:19302`）；跨网络环境可能需要自行配置 TURN 服务器
- 在线私密消息的有效期与一次性销毁在服务端校验，提取码为 6 位十六进制

## 许可证

ISC
