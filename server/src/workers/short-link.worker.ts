import { Worker, Job} from "bullmq";
import { redisConfig, SHORT_LONG_LINK_QUEUE_NAME, shortLongLinkQueueData} from "../queue/short-link.queue";
import pool from "../db/mysql";

export const shortLongLinkWorker = new Worker(SHORT_LONG_LINK_QUEUE_NAME, async (job: Job<shortLongLinkQueueData>) => {
    const { code, longLink } = job.data;
    await pool.execute('INSERT INTO short_link_table (short_link, long_link, created_at) VALUES (?, ?, NOW())', [code, longLink]);
}, { connection: redisConfig, concurrency: 10});

shortLongLinkWorker.on('completed', (job: Job<shortLongLinkQueueData>) => {
    console.log(`Job ${job.id} completed`);
});

shortLongLinkWorker.on('failed', (job, err: Error) => {
    console.error(`Job ${job?.id} failed: ${err.message}`);
});
