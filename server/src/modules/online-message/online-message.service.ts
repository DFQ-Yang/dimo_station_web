import express from 'express';
import { RowDataPacket } from 'mysql2/promise';
import pool from '../../db/mysql';
import crypto from 'crypto';
import 'dotenv/config';

export function startOnlineMessageService(app: express.Express) {
  const router = express.Router();
  // 关键：把 router 挂到 /api 前缀下，前端请求 /api/message 才能命中
  app.use('/api', router);

  // 生成在线消息
  router.post('/message', async (req, res) => {
    const { message, durationMinutes, oneTime } = req.body;
    if (!message) {
      res.status(400).json({ error: 'message is required' });
      return;
    }

    const code = crypto.randomBytes(3).toString('hex');
    const createdAt = new Date();
    // 用前端传来的有效期（分钟），默认 7 天
    const minutes = Number(durationMinutes) > 0 ? Number(durationMinutes) : 7 * 24 * 60;
    const expiresAt = new Date(Date.now() + minutes * 60 * 1000);
    const oneTimeFlag = oneTime ? 1 : 0;
    const [rows] = await pool.execute(
      'INSERT INTO online_message_table (code, message, created_at, expires_at, one_time) VALUES (?, ?, ?, ?, ?)',
      [code, message, createdAt, expiresAt, oneTimeFlag]
    ) as RowDataPacket[];
    if (rows.affectedRows === 1) {
      res.json({ code });
    } else {
      res.status(500).json({ error: 'message insert failed' });
    }
  });

  // 解析在线消息
  router.get('/message/:code', async (req, res) => {
    const { code } = req.params;
    if (!code) {
      res.status(400).json({ error: 'code is required' });
      return;
    }

    const [rows] = await pool.execute('SELECT * FROM online_message_table WHERE code = ?', [code]) as RowDataPacket[];
    if (rows.length === 1) {
      if(new Date(rows[0].expires_at).getTime() < Date.now()){
        res.status(404).json({ error: 'message expired' });
        return;
      }
      const msg = rows[0].message;
      const oneTime = Boolean(rows[0].one_time);
      // 一次性消息：读取后立即销毁
      if (oneTime) {
        await pool.execute('DELETE FROM online_message_table WHERE code = ?', [code]);
      }
      res.json({ message: msg, oneTime });
    } else {
      res.status(404).json({ error: 'message not found' });
    }
  });
}
