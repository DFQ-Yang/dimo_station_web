---
name: personal-website-with-p2p-file-transfer
overview: 使用 React + Vite 构建个人网站，包含首页（介绍+blog）和应用中心（P2P 文件互传为首個应用）。后端用 Node.js + WebSocket 做信令服务器。采用腾讯官网风格设计，左侧竖式导航栏。
design:
  architecture:
    framework: react
    component: tdesign
  styleKeywords:
    - 腾讯官网风格
    - 简洁大气
    - 卡片式布局
    - 左侧竖式导航
    - 留白充足
    - 现代简约
    - 橙色主色调
  fontSystem:
    fontFamily: PingFang SC, Microsoft YaHei, sans-serif
    heading:
      size: 32px
      weight: 600
    subheading:
      size: 20px
      weight: 500
    body:
      size: 16px
      weight: 400
  colorSystem:
    primary:
      - "#893701"
      - "#b33e00"
      - "#ff6600"
    background:
      - "#FFFFFF"
      - "#F5F7FA"
      - "#F0F2F5"
    text:
      - "#000000"
      - "#333333"
      - "#666666"
      - "#FFFFFF"
    functional:
      - "#00A870"
      - "#E34D59"
      - "#FF9A00"
      - "#0052D9"
todos:
  - id: init-project
    content: 初始化 Vite + React + TypeScript 项目，配置 Tailwind CSS 和 React Router
    status: in_progress
  - id: build-layout-navbar
    content: 实现主布局组件和左侧竖式导航栏（Navbar）
    status: pending
    dependencies:
      - init-project
  - id: build-home-page
    content: 实现首页（Hero区域 + 关于区域 + Blog列表）
    status: pending
    dependencies:
      - build-layout-navbar
  - id: build-apps-center
    content: 实现应用中心页面（卡片式布局，含P2P文件传输入口）
    status: pending
    dependencies:
      - build-layout-navbar
  - id: build-signal-server
    content: 实现 Node.js 信令服务器（房间管理 + WebSocket 消息转发）
    status: pending
  - id: build-webrtc-service
    content: 实现前端 WebRTC Service 和信令通信 Service
    status: pending
    dependencies:
      - build-signal-server
  - id: build-p2p-ui
    content: 实现 P2P 文件传输应用前端（房间加入 + 文件发送/接收/确认 + 进度显示）
    status: pending
    dependencies:
      - build-webrtc-service
  - id: test-integrate
    content: 端到端测试 P2P 文件传输流程，修复问题并优化体验
    status: pending
    dependencies:
      - build-p2p-ui
---

## 用户需求

### 网站整体结构

- 首页 `/` 和 `/index.html`：用于介绍网站 + 写 blog
- 应用页面：为各个应用提供入口
- 顶部横式导航栏（navbar），在首页和应用中心之间切换

### 首页设计

- 参考腾讯官网风格（简洁大公司风）
- 顶部横式 navbar 连接各个功能（首页、应用中心、GitHub外链）
- 用于介绍网站和写 blog

### 应用中心

- 第一个应用：P2P 线上文件互传
- 入口设计待定（简单即可）

### P2P 文件传输应用详细需求

- 通过输入"密令"双方建立连接
- 双方可以互相上传数据
- **校验机制**：选择文件时不立刻传输，等对方看到文件名和大小后，确认后再开始传输
- **传输大小**：最好不限制（P2P 只涉及 client-client 数据交换，不涉及服务器流量）
- **技术建议**（来自 deepseek）：
- 流式传输更好
- 内存管理：不要让缓存炸了
- 浏览器标签参考

### 技术选型（已确认）

- 前端：React + Vite（现代主流）
- 后端信令服务器：Node.js + WebSocket（轻量，只负责连接建立，不传输文件数据）
- 部署：自己的服务器（有公网 IP）
- P2P 方案：WebRTC（浏览器间直接通信）
- 首页风格：腾讯官网风格（简洁大公司风）

### 项目上下文

- 工作目录：`a:/CodeBuddy/personal_web/`
- 当前工作区为空（新项目）
- OS：Windows (win32), Shell: PowerShell

## 技术栈

### 前端

- **框架**: React 18 + TypeScript + Vite
- **路由**: React Router v6
- **样式**: Tailwind CSS（原子化CSS，快速开发）
- **P2P通信**: WebRTC (原生API) + simple-peer 库（简化 WebRTC 连接管理）
- **状态管理**: React Context + useReducer（轻量，满足当前需求）
- **UI组件**: 自研组件（参考腾讯官网风格）

### 后端（信令服务器）

- **运行时**: Node.js
- **WebSocket**: ws 库（轻量 WebSocket 实现）
- **信令协议**: 自定义 JSON 协议，通过房间号（密令）匹配两端
- **部署**: 可独立运行，也可与前端同机部署

### P2P 文件传输核心技术

- **连接建立**: WebRTC + STUN/TURN 服务器（使用公共 STUN 服务器，如 Google 的 stun:stun.l.google.com:19302）
- **数据传输**: WebRTC DataChannel（SCTP 协议，支持可靠传输）
- **流式传输**: 使用 ReadableStream + DataChannel 分块传输，每块 16KB~64KB
- **内存管理**: 
- 使用 StreamSaver.js 或 recipients 端通过 createObjectURL 流式写入
- 发送端：文件切片后逐块发送，不一次性加载整个文件到内存
- 接收端：使用 append to existing Blob 或 StreamSaver 写入磁盘
- **传输校验**: 
- 文件信息（文件名、大小、类型）先通过 DataChannel 发送
- 接收方确认后，发送方才开始传输
- 每块数据传输后可带简单校验和（CRC32 或省略，依赖 SCTP 可靠性）

---

## 实现方案

### 系统架构

```
┌─────────────────────────────────────────────────────────┐
│                     浏览器客户端                         │
│  ┌──────────────────────────────────────────────────┐  │
│  │          顶部横式导航栏（Navbar）                    │  │
│  └──────────────────────────────────────────────────┘  │
│  ┌──────────┐  ┌──────────┐  ┌─────────────────────┐  │
│  │ 首页组件  │  │ 应用中心  │  │ P2P文件传输应用     │  │
│  └──────────┘  └──────────┘  └─────────────────────┘  │
│  ┌──────────────────────────────────────────────────┐  │
│  │          WebRTC Service (P2P核心)                 │  │
│  └──────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────┘
                         ↕ WebSocket
┌─────────────────────────────────────────────────────────┐
│              信令服务器 (Node.js + ws)                   │
│  - 房间管理（密令 → [peer1, peer2]）                    │
│  - SDP offer/answer 转发                                │
│  - ICE candidate 转发                                    │
└─────────────────────────────────────────────────────────┘
                         ↕
┌─────────────────────────────────────────────────────────┐
│          公共STUN服务器（NAT穿透）                        │
│  Google: stun:stun.l.google.com:19302                   │
└─────────────────────────────────────────────────────────┘
```

### 前端路由设计

```
/               → 首页（网站介绍 + blog入口）
/apps           → 应用中心（各应用入口卡片）
/apps/p2p-transfer → P2P文件传输应用
```

### P2P 文件传输流程

```
用户A                信令服务器              用户B
  |                     |                     |
  |-- 加入房间(密令) -->|                     |
  |                     |<-- 加入房间(密令) ---|
  |<-- 房间已满(开始匹配)---|                     |
  |                     |-- 交换 SDP/ICE -->  |
  |<====== WebRTC 连接建立 ======>|            |
  |                     |                     |
  |-- 选择文件 -->       |                     |
  |-- 发送文件信息 ----->| (通过DataChannel)   |
  |                     |                     |
  |                     |<- 收到文件信息       |
  |                     |   显示文件名/大小    |
  |                     |   等待用户B确认      |
  |<-- 确认接收 --------|<---- 确认信号 -------|
  |                     |                     |
  |-- 开始分块传输 ----->| (DataChannel)      |
  |   (流式，每块16KB) ->|                     |
  |                     |<- 流式写入磁盘 ------|
  |                     |   传输进度实时更新    |
  |<-- 传输完成 --------|<---- 完成信号 -------|
```

---

## 实现细节

### 1. 项目初始化

- 使用 Vite 创建 React + TypeScript 项目
- 配置 Tailwind CSS
- 配置 React Router

### 2. 顶部横式导航栏

- 固定在顶部，全宽显示
- 左侧：网站 Logo/名称
- 中间：导航链接（首页、应用中心）
- 右侧：GitHub 外链图标
- 移动端：汉堡菜单
- 参考腾讯官网的简洁风格

### 3. 首页

- Hero 区域：网站标题 + 简短介绍
- 关于我/关于网站区域
- Blog 文章列表区域（初期可用静态数据，后期接入 Markdown）
- 整体风格：简洁、大气、蓝色主色调（参考腾讯官网）

### 4. 应用中心

- 卡片式布局，每个应用一个卡片
- 卡片内容：应用图标、名称、简短描述
- 第一个卡片：P2P 文件传输
- 预留位置：后续添加更多应用

### 5. P2P 文件传输应用

#### 5.1 信令服务器（Node.js）

```typescript
// 核心逻辑（伪代码）
interface Room {
  code: string;        // 密令
  peers: Set<WebSocket>; // 房间内的连接
  createdAt: number;   // 创建时间（用于过期清理）
}

// 协议
type SignalMessage = 
  | { type: 'join', roomCode: string }
  | { type: 'leave', roomCode: string }
  | { type: 'offer', sdp: string }
  | { type: 'answer', sdp: string }
  | { type: 'ice-candidate', candidate: RTCIceCandidate }
  | { type: 'room-full' }  // 房间已满（2人）
  | { type: 'peer-left' }   // 对方离开
```

#### 5.2 前端 WebRTC Service

```typescript
class P2PTransferService {
  // 核心方法
  async joinRoom(roomCode: string): Promise<void>
  async sendFile(file: File): Promise<void>
  async acceptFile(fileId: string): Promise<void>
  async rejectFile(fileId: string): Promise<void>
  
  // 事件
  onFileReceived: (file: ReceivedFile) => void
  onProgress: (fileId: string, progress: number) => void
  onPeerConnected: () => void
  onPeerDisconnected: () => void
}
```

#### 5.3 流式传输实现

- **发送端**：

1. 将 File 对象通过 `slice()` 分块（每块 16KB）
2. 通过 DataChannel 逐块发送
3. 每块发送后等待 `bufferedAmount` 降低到阈值以下再发下一块（背压控制）

- **接收端**：

1. 收到文件头信息后，创建 `WritableStream`（或使用 StreamSaver.js）
2. 收到数据块后写入流
3. 接收完成后关闭流，触发下载

#### 5.4 内存优化

- DataChannel 的 `bufferedAmount` 属性用于背压控制
- 发送端：当 `bufferedAmount > 16MB` 时暂停发送，等待 `bufferedamountlow` 事件
- 接收端：使用 StreamSaver.js 直接写入磁盘，不缓存完整文件到内存

---

## 目录结构

```
personal_web/
├── server/                          # 信令服务器
│   ├── package.json
│   ├── tsconfig.json
│   └── src/
│       ├── index.ts                 # 服务器入口
│       ├── room-manager.ts         # 房间管理逻辑
│       └── types.ts                # 信令消息类型定义
│
├── client/                          # 前端项目（Vite + React）
│   ├── package.json
│   ├── vite.config.ts
│   ├── tsconfig.json
│   ├── tailwind.config.js
│   ├── postcss.config.js
│   ├── index.html
│   └── src/
│       ├── main.tsx                # 入口文件
│       ├── App.tsx                 # 根组件（路由配置）
│       ├── index.css               # 全局样式 + Tailwind 指令
│       │
│       ├── components/             # 通用组件
│       │   ├── Navbar/            # 顶部横式导航栏
│       │   │   ├── Navbar.tsx
│       │   │   └── Navbar.module.css
│       │   └── Layout/            # 页面布局组件
│       │       └── MainLayout.tsx
│       │
│       ├── pages/                  # 页面组件
│       │   ├── Home/              # 首页
│       │   │   ├── Home.tsx
│       │   │   └── components/
│       │   │       ├── Hero.tsx
│       │   │       ├── About.tsx
│       │   │       └── BlogList.tsx
│       │   │
│       │   ├── Apps/              # 应用中心
│       │   │   ├── Apps.tsx
│       │   │   └── components/
│       │   │       └── AppCard.tsx
│       │   │
│       │   └── P2PTransfer/       # P2P文件传输应用
│       │       ├── P2PTransfer.tsx
│       │       └── components/
│       │           ├── RoomJoin.tsx      # 加入房间（输入密令）
│       │           ├── FileSender.tsx    # 文件发送区域
│       │           ├── FileReceiver.tsx  # 文件接收区域（含确认）
│       │           ├── TransferProgress.tsx # 传输进度
│       │           └── PeerStatus.tsx    # 连接状态显示
│       │
│       ├── services/               # 业务服务层
│       │   ├── webrtc.service.ts   # WebRTC 封装
│       │   ├── signal.service.ts   # 信令服务器 WebSocket 通信
│       │   └── file-transfer.service.ts # 文件传输逻辑（分块/流式）
│       │
│       ├── hooks/                  # 自定义 Hooks
│       │   ├── useWebRTC.ts
│       │   ├── useFileTransfer.ts
│       │   └── useSignaling.ts
│       │
│       ├── types/                  # TypeScript 类型定义
│       │   ├── webrtc.types.ts
│       │   └── file.types.ts
│       │
│       └── utils/                  # 工具函数
│           ├── file.utils.ts       # 文件相关工具
│           └── format.utils.ts     # 格式化工具
│
└── README.md
```

---

## 关键代码结构

### 信令消息类型

```typescript
// server/src/types.ts
export interface SignalMessage {
  type: 'join' | 'leave' | 'offer' | 'answer' | 'ice-candidate' | 'room-full' | 'peer-left';
  roomCode?: string;
  sdp?: string;
  candidate?: RTCIceCandidateInit;
}

export interface Room {
  code: string;
  peers: Set<WebSocket>;
  createdAt: number;
}
```

### WebRTC Service 接口

```typescript
// client/src/types/webrtc.types.ts
export interface FileTransferRequest {
  fileId: string;
  fileName: string;
  fileSize: number;
  fileType: string;
}

export interface FileChunk {
  fileId: string;
  chunkIndex: number;
  totalChunks: number;
  data: ArrayBuffer;
}

export interface TransferProgress {
  fileId: string;
  transferred: number;
  total: number;
  status: 'pending' | 'transferring' | 'completed' | 'failed';
}
```

---

## 实施注意事项

### 性能优化

1. **DataChannel 缓冲控制**：监控 `bufferedAmount`，实现背压控制，防止内存溢出
2. **大文件处理**：使用 `File.slice()` 分块读取，不一次性加载到内存
3. **接收端流式写入**：使用 StreamSaver.js 或 WritableStream API

### 安全性

1. 房间密令应为随机生成或用户自定义，避免冲突
2. 房间人数限制为2人，满员后拒绝新加入
3. 房间闲置超时自动清理（如 5 分钟无活动）

### 兼容性

1. WebRTC 在现代浏览器中支持良好，但需注意 Safari 的特殊处理
2. StreamSaver.js 用于兼容不支持 WritableStream 的浏览器
3. DataChannel 的 `maxRetransmits` 和 `ordered` 参数可根据需求调整

### 部署

1. 前端构建后部署到服务器静态目录
2. 信令服务器使用 PM2 或类似工具守护进程
3. 使用 Nginx 反向代理 WebSocket 连接（如果需要）

## 设计风格

### 整体风格：腾讯官网风格（简洁大公司风）

参考腾讯官网的设计语言：

- **布局**：顶部固定横式导航栏 + 下方内容区域
- **色彩**：蓝色主色调（#0052D9 腾讯蓝）+ 白色背景 + 浅灰分割线
- **排版**：清晰的信息层级，大量留白，内容聚焦
- **图标**：简洁的线性图标或面性图标

### 首页设计

#### 1. 顶部 Hero 区域

- 大标题："欢迎来到我的个人网站"
- 副标题：简短的自我介绍或网站定位
- 背景：浅蓝色渐变或纯色，简洁大气

#### 2. 关于区域

- 标题："关于本站"
- 卡片式内容展示
- 简洁的文字介绍

#### 3. Blog 区域

- 标题："最新文章"
- 文章卡片列表（标题 + 摘要 + 日期）
- 初期使用静态数据

#### 4. 页脚

- 版权信息
- GitHub/联系方式链接

### 应用中心设计

- **布局**：卡片网格布局（响应式，2~3列）
- **卡片设计**：
- 应用图标（左上角或居中）
- 应用名称
- 简短描述
- 悬停效果：轻微上移 + 阴影加深
- **第一个应用卡片**：P2P 文件传输（配一个文件/传输图标）

### P2P 文件传输应用设计

#### 页面布局

- 顶部：返回按钮 + 页面标题
- 中部：
- **连接区域**（未连接时）：输入密令 + 加入按钮
- **传输区域**（连接后）：
    - 左侧：本地文件选择 + 发送列表
    - 右侧：接收文件列表 + 确认操作
- 底部：连接状态指示

#### 交互设计

- 文件选择后，在对方屏幕上显示待确认文件卡片
- 确认/拒绝按钮明显
- 传输进度条实时更新
- 传输完成后显示成功状态

### 顶部导航栏设计

- **布局**：固定在顶部，全宽显示
- **左侧**：网站 Logo/名称
- **中间**：导航链接（首页、应用中心）
- **右侧**：GitHub 外链图标
- **选中状态**：当前页面高亮（底部边框或背景色）
- **移动端**：汉堡菜单，点击后下拉显示导航链接

### 响应式设计

- 桌面端：顶部导航栏 + 下方内容
- 平板/移动端：顶部导航栏（汉堡菜单）+ 下方内容

## Agent Extensions

### SubAgent

- **code-explorer**
- 用途：在项目实施过程中，当需要跨多个文件搜索、目录探索或模式匹配时使用
- 预期结果：快速定位相关代码，确保修改的准确性