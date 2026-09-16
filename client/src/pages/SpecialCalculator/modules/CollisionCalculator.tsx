import { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import {
  collisionProbability,
  randomBytesCollisionInfo,
  formatCount,
  formatPercent,
  sampleSeries,
} from '../../../utils/math';
import Stat from '../components/Stat';

const PRESETS = [0.1, 1, 10, 100]; // n_max = 倍数 × n50

const CollisionCalculator = () => {
  const [bytes, setBytes] = useState(16);
  const [maxNStr, setMaxNStr] = useState('');
  const [revNStr, setRevNStr] = useState('1000000');
  const [revPStr, setRevPStr] = useState('0.5');

  const info = useMemo(() => randomBytesCollisionInfo(bytes), [bytes]);

  const maxN = useMemo(() => {
    const parsed = parseFloat(maxNStr);
    if (isFinite(parsed) && parsed > 0) return parsed;
    return info.halfCollisionCount * 2; // 默认范围
  }, [maxNStr, info.halfCollisionCount]);

  const series = useMemo(
    () => sampleSeries((n) => collisionProbability(info.spaceSize, n), maxN, 60),
    [info.spaceSize, maxN],
  );

  const rev = useMemo(() => {
    const n = parseFloat(revNStr);
    const p = parseFloat(revPStr);
    if (!isFinite(n) || n <= 0 || !isFinite(p) || p <= 0 || p >= 1) return null;
    const denom = 2 * -Math.log(1 - p);
    const Nreq = (n * n) / denom;
    const bits = Math.log2(Nreq);
    return { n, p, Nreq, bits, bytes: bits / 8, hexLen: bits / 4 };
  }, [revNStr, revPStr]);

  return (
    <div className="space-y-8">
      {/* 字节数 → 空间大小 / 50% 碰撞数量 */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            字节数 x（crypto.randomBytes(x)）
          </label>
          <input
            type="number"
            min={1}
            max={64}
            value={bytes}
            onChange={(e) => setBytes(Math.max(1, Math.min(64, Number(e.target.value) || 1)))}
            className="w-full p-3 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary"
          />
        </div>
        <div className="grid grid-cols-2 gap-3 text-sm">
          <Stat label="Hex 长度" value={`${info.hexLength} 位`} />
          <Stat label="空间位数" value={`${info.bits} bit`} />
          <Stat label="总空间 N" value={formatCount(info.spaceSize)} />
          <Stat label="50% 碰撞数量" value={formatCount(Math.round(info.halfCollisionCount))} />
        </div>
      </div>

      {/* 碰撞概率 P 随生成数量 n 的变化曲线 */}
      <div>
        <div className="flex flex-wrap items-end gap-3 mb-4">
          <div className="flex-1 min-w-[200px]">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              生成数量上限 n_max（支持科学计数，如 2e19）
            </label>
            <input
              type="text"
              value={maxNStr}
              placeholder={formatCount(Math.round(info.halfCollisionCount * 2))}
              onChange={(e) => setMaxNStr(e.target.value)}
              className="w-full p-3 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>
          <div className="flex gap-2">
            {PRESETS.map((m) => (
              <button
                key={m}
                onClick={() => setMaxNStr(String(Math.round(info.halfCollisionCount * m)))}
                className="px-3 py-2 text-xs rounded-md border border-gray-300 text-gray-600 hover:bg-gray-100"
              >
                {m === 1 ? 'n₅₀' : `${m}×n₅₀`}
              </button>
            ))}
          </div>
        </div>

        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={series} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="colP" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#0052D9" stopOpacity={0.4} />
                  <stop offset="95%" stopColor="#0052D9" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#eee" />
              <XAxis dataKey="x" tickFormatter={(v) => formatCount(Number(v))} tick={{ fontSize: 11 }} />
              <YAxis
                tickFormatter={(v) => `${(Number(v) * 100).toFixed(0)}%`}
                domain={[0, 1]}
                tick={{ fontSize: 11 }}
              />
              <Tooltip
                formatter={(v) => formatPercent(Number(v))}
                labelFormatter={(v) => `n = ${formatCount(Number(v))}`}
              />
              <Area
                type="monotone"
                dataKey="y"
                stroke="#0052D9"
                fill="url(#colP)"
                strokeWidth={2}
                name="碰撞概率"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
        <p className="text-xs text-gray-500 mt-2">
          横轴为生成数量 n，纵轴为至少发生一次碰撞的概率 P。曲线基于生日悖论近似 P = 1 − e^(−n(n−1)/2N)。
        </p>
      </div>

      {/* 反推：给定 n 与目标概率 p，需要多大空间 */}
      <div>
        <h3 className="font-semibold text-gray-900 mb-3">反推：给定 n 与目标概率 p，需要多大空间</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="flex gap-3">
            <div className="flex-1">
              <label className="block text-sm font-medium text-gray-700 mb-2">生成数量 n</label>
              <input
                type="text"
                value={revNStr}
                onChange={(e) => setRevNStr(e.target.value)}
                className="w-full p-3 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </div>
            <div className="flex-1">
              <label className="block text-sm font-medium text-gray-700 mb-2">目标概率 p</label>
              <input
                type="text"
                value={revPStr}
                onChange={(e) => setRevPStr(e.target.value)}
                className="w-full p-3 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </div>
          </div>
          {rev ? (
            <div className="grid grid-cols-2 gap-3 text-sm">
              <Stat label="所需位数" value={`${rev.bits.toFixed(2)} bit`} />
              <Stat label="所需字节" value={`${rev.bytes.toFixed(2)} B`} />
              <Stat label="所需 Hex 长度" value={`${rev.hexLen.toFixed(2)} 位`} />
              <Stat label="所需空间 N" value={formatCount(rev.Nreq)} />
            </div>
          ) : (
            <div className="text-sm text-gray-400 self-center">请输入合法的 n &gt; 0 且 0 &lt; p &lt; 1</div>
          )}
        </div>
      </div>
    </div>
  );
};

export default CollisionCalculator;
