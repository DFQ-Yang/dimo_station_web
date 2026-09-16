import { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
} from 'recharts';
import {
  optimalBloomFilter,
  bloomFalsePositive,
  formatCount,
  formatPercent,
  formatBytes,
  sampleSeries,
} from '../../../utils/math';
import Stat from '../components/Stat';

const BloomCalculator = () => {
  const [nStr, setNStr] = useState('1000000');
  const [pStr, setPStr] = useState('0.01');

  const n = parseFloat(nStr);
  const p = parseFloat(pStr);

  const optimal = useMemo(() => {
    if (!isFinite(n) || n <= 0 || !isFinite(p) || p <= 0 || p >= 1) return null;
    return optimalBloomFilter(n, p);
  }, [n, p]);

  const series = useMemo(() => {
    if (!optimal) return [];
    const { m, k } = optimal;
    return sampleSeries((ins) => bloomFalsePositive(m, ins, k), n, 60);
  }, [optimal, n]);

  return (
    <div className="space-y-8">
      {/* 输入 + 最优参数 */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="flex gap-3">
          <div className="flex-1">
            <label className="block text-sm font-medium text-gray-700 mb-2">元素数量 n</label>
            <input
              type="text"
              value={nStr}
              onChange={(e) => setNStr(e.target.value)}
              className="w-full p-3 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>
          <div className="flex-1">
            <label className="block text-sm font-medium text-gray-700 mb-2">目标误判率 p</label>
            <input
              type="text"
              value={pStr}
              onChange={(e) => setPStr(e.target.value)}
              className="w-full p-3 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>
        </div>
        {optimal ? (
          <div className="grid grid-cols-2 gap-3 text-sm">
            <Stat label="位数组 m" value={formatCount(Math.round(optimal.m))} />
            <Stat label="哈希函数 k" value={String(optimal.k)} />
            <Stat label="占用内存" value={formatBytes(optimal.memoryBytes)} />
            <Stat label="每元素位数" value={optimal.bitsPerElement.toFixed(2)} />
          </div>
        ) : (
          <div className="text-sm text-gray-400 self-center">请输入合法的 n &gt; 0 且 0 &lt; p &lt; 1</div>
        )}
      </div>

      {/* 误判率随插入数量变化 */}
      {optimal && (
        <div>
          <h3 className="font-semibold text-gray-900 mb-3">
            误判率随插入数量变化（m={formatCount(Math.round(optimal.m))}，k={optimal.k}）
          </h3>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={series} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#eee" />
                <XAxis dataKey="x" tickFormatter={(v) => formatCount(Number(v))} tick={{ fontSize: 11 }} />
                <YAxis
                  tickFormatter={(v) => `${(Number(v) * 100).toFixed(2)}%`}
                  tick={{ fontSize: 11 }}
                />
                <Tooltip
                  formatter={(v) => formatPercent(Number(v))}
                  labelFormatter={(v) => `插入 ${formatCount(Number(v))}`}
                />
                <ReferenceLine
                  y={p}
                  stroke="#ef4444"
                  strokeDasharray="4 4"
                  label={{
                    value: `目标 ${formatPercent(p)}`,
                    position: 'insideTopRight',
                    fontSize: 11,
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="y"
                  stroke="#0052D9"
                  strokeWidth={2}
                  dot={false}
                  name="误判率"
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
          <p className="text-xs text-gray-500 mt-2">
            实线为实际误判率，红色虚线为目标值 p。最优参数下，插入满 n 个元素时误判率恰好约为 p。
          </p>
        </div>
      )}
    </div>
  );
};

export default BloomCalculator;
