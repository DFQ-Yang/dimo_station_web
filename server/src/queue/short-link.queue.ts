import { Queue } from "bullmq";
import { createClient } from "redis";
import 'dotenv/config';

// redis 配置
export const redisConfig = {
  socket: {
    host: process.env.REDIS_HOST || 'localhost',
    port: Number(process.env.REDIS_PORT) || 6379,
  },
  password: process.env.REDIS_PASSWORD || '<PASSWORD>',
};

// 创建 redis 客户端
export const redisClient = createClient(redisConfig);

// 声明长短链接队列数据对象类型
export interface shortLongLinkQueueData {
    code: string;
    longLink: string;
}

export const SHORT_LONG_LINK_QUEUE_NAME = 'shortLongLinkQueue';

// 创建BullMQ长短链接队列
export const shortLongLinkQueue = new Queue<shortLongLinkQueueData>(SHORT_LONG_LINK_QUEUE_NAME, {
    connection: redisConfig,
    defaultJobOptions: {
        attempts: 3,
        backoff: {
            type: 'exponential',
            delay: 1000,
        },
        removeOnComplete: true,
        removeOnFail: 1000,
    },
});