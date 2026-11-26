import 'dotenv/config';
import express from 'express';
import crypto from 'crypto';
import cluster from 'node:cluster';
import pool from '../../db/mysql';
import { RowDataPacket } from 'mysql2';
import { deleteFile, fileExists, getDownloadURL, getUploadURL } from '../../service/r2';

const MAX_FILE_SIZE = 20 * 1024 * 1024;
const EXPIRE_MS = 24 * 60 * 60 * 1000;
const KEY_PREFIX = 'dimo-station-file-transfer/files/';

export function startFileTransferService(app: express.Express) {
  const router = express.Router();
  app.use('/api/file-transfer', router);

  const generateCode = async (): Promise<string> => {
    for (let i = 0; i < 100; i++) {
      const candidate = crypto.randomBytes(4).toString('hex');
      const [rows] = await pool.execute('SELECT 1 FROM file_transfer_table WHERE code = ?', [candidate]) as [RowDataPacket[], unknown[]];
      if (rows.length === 0) return candidate;
    }
    return '';
  };

  const getRecord = async (code: string): Promise<RowDataPacket | null> => {
    const [rows] = await pool.execute('SELECT * FROM file_transfer_table WHERE code = ?', [code]) as [RowDataPacket[], unknown[]];
    return rows[0] ?? null;
  };

  const isExpired = (record: RowDataPacket): boolean => new Date(record.expires_at).getTime() < Date.now();

  // 兜底：上传方没通知完成时，领取方查询时按需向 R2 确认一次，不引入定时轮询
  const ensureUploaded = async (code: string, record: RowDataPacket): Promise<boolean> => {
    if (record.status !== 0) return true;
    if (!(await fileExists(`${KEY_PREFIX}${code}`))) return false;
    await pool.execute('UPDATE file_transfer_table SET status = 1 WHERE code = ?', [code]);
    return true;
  };


  // 1. 前端先提交文件信息，后端校验后返回提取码和 R2 上传签名地址
  router.post('/upload', async (req, res) => {
    const { fileName, fileSize, fileType } = req.body ?? {};
    const name = typeof fileName === 'string' ? fileName.trim() : '';
    const size = Number(fileSize);
    const contentType = typeof fileType === 'string' && fileType ? fileType : 'application/octet-stream';

    if (!name || !Number.isFinite(size) || size <= 0) {
      res.status(400).json({ error: 'fileName and fileSize are required' });
      return;
    }
    if (size > MAX_FILE_SIZE) {
      res.status(400).json({ error: 'file size is too large (max 20MB)' });
      return;
    }

    const code = await generateCode();
    if (!code) {
      res.status(500).json({ error: 'code generate failed' });
      return;
    }

    const key = `${KEY_PREFIX}${code}`;
    const uploadURL = await getUploadURL(key, contentType);
    const expiresAt = new Date(Date.now() + EXPIRE_MS);

    await pool.execute(
      'INSERT INTO file_transfer_table (code, fileName, fileSize, fileType, expires_at, status) VALUES (?, ?, ?, ?, ?, 0)',
      [code, name, size, contentType, expiresAt],
    );

    // 只返回提取码和签名地址，文件本体不入服务器
    res.json({ code, uploadURL });
  });

  // 2. 前端 PUT 上传到 R2 成功后主动通知，避免靠轮询猜上传状态
  router.post('/upload/:code/complete', async (req, res) => {
    const code = req.params.code;
    const record = await getRecord(code);
    if (!record || isExpired(record)) {
      res.status(404).json({ error: 'file not found or expired' });
      return;
    }
    await pool.execute('UPDATE file_transfer_table SET status = 1 WHERE code = ?', [code]);
    res.json({ message: 'file upload completed' });
  });

  router.get('/:code', async (req, res) => {
    const record = await getRecord(req.params.code);
    if (!record || isExpired(record)) {
      res.status(404).json({ error: 'file not found or expired' });
      return;
    }
    if (!(await ensureUploaded(req.params.code, record))) {
      res.status(404).json({ error: 'file is pending to upload', pending: true });
      return;
    }
    res.json({ fileName: record.fileName, fileSize: record.fileSize, fileType: record.fileType });
  });

  router.get('/:code/download', async (req, res) => {
    const record = await getRecord(req.params.code);
    if (!record || isExpired(record)) {
      res.status(404).json({ error: 'file not found or expired' });
      return;
    }
    if (!(await ensureUploaded(req.params.code, record))) {
      res.status(404).json({ error: 'file is pending to upload', pending: true });
      return;
    }
    const downloadURL = await getDownloadURL(`${KEY_PREFIX}${req.params.code}`, record.fileName);
    res.json({ downloadURL });
  });

  // 统一 24 小时删除：清理到期记录及 R2 对象，只在一个 worker 上跑
  const cleanupExpired = async () => {
    const [rows] = await pool.execute('SELECT code FROM file_transfer_table WHERE expires_at < NOW()') as [RowDataPacket[], unknown[]];
    for (const row of rows) {
      await deleteFile(`${KEY_PREFIX}${row.code}`);
      await pool.execute('DELETE FROM file_transfer_table WHERE code = ?', [row.code]);
    }
  };

  if (cluster.isPrimary || cluster.worker?.id === 1) {
    cleanupExpired().catch((err) => console.error('文件清理失败:', err));
    setInterval(() => cleanupExpired().catch((err) => console.error('文件清理失败:', err)), 30 * 60 * 1000);
  }
}
