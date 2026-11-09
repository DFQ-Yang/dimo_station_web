import express from 'express';
import { RowDataPacket } from 'mysql2/promise';
import pool from '../../db/mysql';
import crypto from 'crypto';
import cors from 'cors';
import { RedisClientType } from 'redis';
import { BloomFilter } from 'bloom-filters';
import 'dotenv/config';
import { shortLongLinkQueue } from '../../queue/short-link.queue';


export function startShortLongLinkService(app: express.Express, redisClient: RedisClientType<{}, {}, {}, 3, {}>, bloomFilter: BloomFilter){
  const router = express.Router();
  const base_url = process.env.SHORT_LINK_BASE_URL || `http://localhost:${process.env.PORT || 3301}`;

  // 设置跨域
    app.use(cors());
    app.use(express.json());
    app.use('/api', router);

  // 长短链接生成/转换接口
  router.post('/link', async (req, res) => {
    try {
      const raw = req.body?.longLink;
      const type = req.body?.type;

      if(!raw || typeof raw !== 'string'){
        res.status(400).json({ message: 'link is required' });
        return;
      }


      // 原始输入先做协议白名单校验，拦截 javascript:/data:/file: 等危险 scheme
      // 注意：new URL('https://javascript:') 会把 javascript 解析成 hostname，
      // 导致 protocol 白名单失效，因此必须在解析前用正则拦截。
      const rawTrim = raw.trim();
      if (/^(?!https?:)[a-z][a-z0-9+.-]*:/i.test(rawTrim)) {
        res.status(400).json({ message: 'link is not a valid http or https url' });
        return;
      }

      // 补全协议头
      let normalized = rawTrim;
      if(!/^https?:\/\//i.test(normalized)){
        normalized = 'https://' + normalized.replace(/^\/+/, '');
      }

      // 在redis和mysql中查询待插入长链接是否已经存在
      const existingCode = await redisClient.get(normalized);
      if (existingCode) {
        res.json({ shortLink: `${base_url}/s/${existingCode}`, code: existingCode });
        return;
      }
      const [rows] = await pool.execute('SELECT * FROM short_link_table WHERE long_link = ?', [normalized]) as RowDataPacket[];
      if(rows.length > 0){
        const existingCode = rows[0].short_link;
        redisClient.set(normalized, existingCode);
        res.json({ shortLink: `${base_url}/s/${existingCode}`, code: existingCode });
        return;
      }

      // 验证url是否合法
      let target: URL;
      try {
        target = new URL(normalized);
      } catch (err) {
        res.status(400).json({ message: 'link is invalid' });
        return;
      }
      if(target.protocol !== 'https:' && target.protocol !== 'http:'){
        res.status(400).json({ message: 'link is not a valid http or https url' });
        return;
      }
      if(/[:\s\\]/.test(target.hostname) || !target.hostname){
        res.status(400).json({ message: 'link is not a valid url' });
        return;
      }
      // 兜底：WHATWG 解析器会把 https://javascript/ 的 javascript 当作 hostname，
      // 这里显式拒绝这类伪协议混淆写法，避免生成无意义/可疑短链。
      if(/^(javascript|data)$/i.test(target.hostname)){
        res.status(400).json({ message: 'link is not a valid url' });
        return;
      }
      const link = normalized;

      // 自定义短码（可选）：仅允许字母、数字、下划线和连字符，长度 1-30
      const customCode = typeof req.body?.customCode === 'string' ? req.body.customCode.trim() : '';
      if (customCode && !/^[a-zA-Z0-9_-]{1,30}$/.test(customCode)) {
        res.status(400).json({ message: '自定义短码仅支持字母、数字、下划线和连字符，长度 1-30' });
        return;
      }

      // 校验自定义短码是否已被占用
      if (customCode) {
        const [dup] = await pool.execute('SELECT * FROM short_link_table WHERE short_link = ?', [customCode]) as [RowDataPacket[], any[]];
        if (dup.length > 0) {
          res.status(409).json({ message: '自定义短码已被占用，请换一个' });
          return;
        }
      }

      // 生成并拼接链接（优先使用自定义短码）
      const code = customCode || type === 'short' ? generateShortLink(link) : generateLongLink(link);
      
      // 将长短链接插入 bullMQ 队列，等待 worker 写入数据库
      await shortLongLinkQueue.add('insert-db-job', {code, longLink: link});
      res.json({ shortLink: `${base_url}/s/${code}`, code });
    } catch (err) {
      console.error('长短链接生成失败:', err);
      res.status(500).json({ message: '长短链接生成失败', error: (err as Error).message });
    }

  });

  // 解析短链接并重定向
  app.get('/s/:code', async (req, res) => {
    let long_link: string | null = null;
    try {
      const { code } = req.params;
      if(!code){
        res.status(400).json({ message: 'code is required' });
        return;
      }

      long_link = await redisClient.get(code);
      if(long_link != null){
        res.redirect(long_link);
        return;
      }
      
      const [rows] = await pool.execute('SELECT * FROM short_link_table WHERE short_link = ?', [code]) as RowDataPacket[];
      if(rows.length === 0){
        res.status(404).json({ message: '链接不存在' });
        return;
      } 
      long_link = rows[0].long_link;
      if(long_link != null){
        redisClient.set(code, long_link);
        res.redirect(long_link);
        return;
      }
    } catch (err) {
      console.error('长短链接查询失败:', err);
      res.status(500).json({ message: '长短链接查询失败', error: (err as Error).message });
    }
  });

  // 长短链接生成函数
  function generateShortLink(link: any) {
    let count = 0;
    while(true){
      const shortLink = crypto.randomBytes(4).toString('hex');
      if(!bloomFilter.has(shortLink)) return shortLink;
      count++;
      if(count > 100){
        throw new Error('重复生成短链接失败，请联系管理员扩容短码池');
      }
    }
  }

  function generateLongLink(link: any) {
    let count = 0;
    while(true){
      const longLink = crypto.randomBytes(64).toString('hex');
      if(!bloomFilter.has(longLink)) return longLink;
      count++;
      if(count > 100){
        throw new Error('重复生成长链接失败，请联系管理员扩容长码池');
      }
    }
  }
}
