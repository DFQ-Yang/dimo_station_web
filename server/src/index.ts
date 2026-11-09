import { createServer } from "http";
import { startShortLongLinkService } from "./modules/short-link/short-link.service";
import { startOnlineMessageService } from "./modules/online-message/online-message.service";
import { startP2PTransferService } from "./modules/p2p-transfer/p2p-transfer.service";
import cluster from 'node:cluster';
import { BloomFilter } from 'bloom-filters';
import os from 'os';
import { testConnection } from './db/mysql';
import pool from './db/mysql';
import { RowDataPacket } from 'mysql2/promise';
import 'dotenv/config';
import { redisClient } from './queue/short-link.queue';
import express from "express";
import cors from "cors";

const app = express();
app.use(cors());
app.use(express.json());

redisClient.on('error', (err) => {
  console.error('Redis 连接错误:', err);
});

// 初始化布隆过滤器
const bloomFilter = BloomFilter.create(100000, 0.01);

if (cluster.isPrimary) {
  // 主进程只负责 fork worker，不创建 Redis/MySQL 连接
  const numCpus = os.cpus().length;
  for (let i = 0; i < numCpus; i++) {
    cluster.fork();
  }
  cluster.on('exit', (worker) => {
    console.log(`worker ${worker.process.pid} 已退出，正在重启...`);
    cluster.fork();
  });
} else {
  // 每个 worker：先等所有依赖就绪，再监听端口
  bootstrap();
}

async function redis_conn() {
  await redisClient.connect();
  console.log('Redis 连接成功');
}

async function bootstrap() {
  // 1. 等 Redis 真正连上（关键：必须先 await，否则请求进来时 client 仍是 closed）
  await redis_conn();

  // 2. 验证数据库连通性
  try {
    await testConnection();
  } catch (err) {
    console.error('MySQL 连接失败:', (err as Error).message);
  }

  // 3. 初始化布隆过滤器
  try {
    const [rows] = await pool.execute('SELECT * FROM short_link_table') as [RowDataPacket[], any[]];
    rows.forEach(row => {
      bloomFilter.add(row.short_link);
    });
    console.log(`布隆过滤器初始化完成，已加载 ${rows.length} 条长短链接`);
  } catch (err) {
    console.error('布隆过滤器初始化失败:', err);
  }

  // 4. 启动bullMQ服务
  await import('./workers/short-link.worker');

  // 5. 全部就绪后再监听端口
  const PORT = Number(process.env.PORT) || 3301;
  const httpServer = createServer();
  startShortLongLinkService(app, redisClient, bloomFilter);
  startP2PTransferService(httpServer);
  startOnlineMessageService(app);
  // 关键：把唯一的 Express app 挂到 httpServer 上，否则所有 HTTP 请求都无人处理（404）
  httpServer.on('request', app);
  httpServer.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
  });
}
