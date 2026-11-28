/** 在线私密消息：写一条消息，生成 6 位提取码与二维码，可设有效期与一次性销毁 */
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';

const MINUTES_5 = 5;
const MINUTES_7D = 7 * 24 * 60; // 10080 分钟

// 将分钟数格式化为「X 天 X 小时 X 分钟」
function formatDuration(minutes: number): string {
  if (minutes < 60) return `${minutes} 分钟`;
  const days = Math.floor(minutes / (24 * 60));
  const hours = Math.floor((minutes % (24 * 60)) / 60);
  const mins = minutes % 60;
  const parts: string[] = [];
  if (days) parts.push(`${days} 天`);
  if (hours) parts.push(`${hours} 小时`);
  if (mins && !days) parts.push(`${mins} 分钟`);
  return parts.join(' ') || `${minutes} 分钟`;
}

const OnlineMessage = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const viewCode = searchParams.get('code'); // 带 code 即为「读取消息」模式

  // —— 创建模式状态 ——
  const [message, setMessage] = useState('');
  const [duration, setDuration] = useState(60); // 默认 1 小时
  const [oneTime, setOneTime] = useState(false);
  const [code, setCode] = useState('');
  const [generating, setGenerating] = useState(false);
  const [copyTip, setCopyTip] = useState('');

  // —— 读取模式状态 ——
  const [viewMessage, setViewMessage] = useState('');
  const [viewOneTime, setViewOneTime] = useState(false);
  const [viewError, setViewError] = useState('');
  const [loadingView, setLoadingView] = useState(false);

  // —— 手动输入提取码 ——
  const [inputCode, setInputCode] = useState('');
  const [inputError, setInputError] = useState('');

  const handleOpenByCode = () => {
    const trimmed = inputCode.trim();
    if (!trimmed) {
      setInputError('请输入提取码');
      return;
    }
    setInputError('');
    navigate(`/apps/online-message?code=${encodeURIComponent(trimmed)}`);
  };

  // 读取模式：挂载时按提取码拉取消息（一次性消息后端会在读取后销毁）
  useEffect(() => {
    if (!viewCode) return;
    const fetchMessage = async () => {
      setLoadingView(true);
      try {
        const res = await fetch(`/api/message/${viewCode}`);
        if (res.status === 404) {
          setViewError('消息不存在、已过期或已被读取');
          return;
        }
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          setViewError(data.message || '读取消息失败');
          return;
        }
        const data = await res.json();
        setViewMessage(data.message);
        setViewOneTime(Boolean(data.oneTime));
      } catch {
        setViewError('网络错误，请稍后重试');
      } finally {
        setLoadingView(false);
      }
    };
    fetchMessage();
  }, [viewCode]);

  const handleGenerate = async () => {
    if (!message.trim()) {
      alert('请先输入要分享的消息内容');
      return;
    }
    setGenerating(true);
    try {
      const res = await fetch('/api/message', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message,
          durationMinutes: Number(duration),
          oneTime,
        }),
      });
      if (!res.ok) {
        let msg = '生成失败';
        try {
          msg = (await res.json()).error || msg;
        } catch {
          // 服务端可能返回非 JSON（如网关 404 页面），忽略解析错误
        }
        alert(msg);
        return;
      }
      const data = await res.json();
      setCode(data.code);
    } catch {
      alert('网络错误，请稍后重试');
    } finally {
      setGenerating(false);
    }
  };

  const handleCopy = async (text: string) => {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
      } else {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      setCopyTip('已复制到剪贴板');
      setTimeout(() => setCopyTip(''), 2000);
    } catch {
      setCopyTip('复制失败，请手动复制');
    }
  };

  const retrieveUrl = code
    ? `${window.location.origin}/apps/online-message?code=${code}`
    : '';

  // —— 读取模式视图 ——
  if (viewCode) {
    return (
      <div className="py-8">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center mb-8">
            <button
              onClick={() => navigate('/apps')}
              className="mr-4 text-gray-700 hover:text-primary transition-colors duration-200"
            >
              ← 返回
            </button>
            <h1 className="text-3xl font-bold text-gray-900">私密消息</h1>
          </div>
          <div className="bg-white rounded-lg shadow p-8">
            {loadingView && <p className="text-gray-500">正在读取消息…</p>}
            {viewError && <p className="text-red-600">{viewError}</p>}
            {viewMessage && (
              <>
                <p className="text-sm text-gray-500 mb-2">以下是这条私密消息的内容：</p>
                <div className="whitespace-pre-wrap break-words p-4 bg-gray-50 rounded-md border border-gray-200 text-gray-900 leading-relaxed">
                  {viewMessage}
                </div>
                <p className="mt-4 text-sm text-gray-400">
                  该消息已被读取{viewOneTime ? '，且已自动销毁' : ''}。
                </p>
              </>
            )}
            <button
              type="button"
              onClick={() => {
                setInputCode('');
                setInputError('');
                navigate('/apps/online-message');
              }}
              className="text-sm text-primary hover:underline self-center"
            >
              使用其他提取码
            </button>
          </div>
        </div>
      </div>
    );
  }

  // —— 创建模式视图 ——
  return (
    <div className="py-8">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center mb-8">
          <button
            onClick={() => navigate('/apps')}
            className="mr-4 text-gray-700 hover:text-primary transition-colors duration-200"
          >
            ← 返回
          </button>
          <h1 className="text-3xl font-bold text-gray-900">在线私密消息</h1>
        </div>

        {!code ? (
          <div className="bg-white rounded-lg shadow p-8 flex flex-col gap-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                消息内容
              </label>
              <textarea
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                rows={6}
                placeholder="输入要分享的私密消息…"
                className="w-full p-4 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary resize-none"
              />
            </div>

            <div>
              <div className="flex justify-between items-center mb-2">
                <label className="text-sm font-medium text-gray-700">消息有效期</label>
                <span className="text-sm text-primary font-medium">
                  {formatDuration(duration)}
                </span>
              </div>
              <input
                type="range"
                min={MINUTES_5}
                max={MINUTES_7D}
                step={5}
                value={duration}
                onChange={(e) => setDuration(Number(e.target.value))}
                className="w-full accent-primary"
              />
              <div className="flex justify-between text-xs text-gray-400 mt-1">
                <span>5 分钟</span>
                <span>7 天</span>
              </div>
            </div>

            <label className="flex items-center gap-3 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={oneTime}
                onChange={(e) => setOneTime(e.target.checked)}
                className="w-5 h-5 accent-primary"
              />
              <span className="text-sm text-gray-700">
                一次性消息（被打开一次后自动销毁）
              </span>
            </label>

            <button
              type="button"
              onClick={handleGenerate}
              disabled={generating}
              className="bg-primary text-white px-8 py-2 rounded-md hover:opacity-90 transition-opacity disabled:opacity-50"
            >
              {generating ? '生成中…' : '生成提取码'}
            </button>

            <div className="border-t border-gray-200 pt-6 flex flex-col gap-3">
              <p className="text-sm font-medium text-gray-800">已经有提取码？直接读取消息</p>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={inputCode}
                  onChange={(e) => { setInputCode(e.target.value); setInputError(''); }}
                  onKeyDown={(e) => { if (e.key === 'Enter') handleOpenByCode(); }}
                  placeholder="输入好友分享的提取码"
                  className="flex-1 min-w-0 px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary"
                />
                <button
                  type="button"
                  onClick={handleOpenByCode}
                  className="bg-gray-200 text-gray-700 px-6 py-2 rounded-md hover:bg-gray-300 transition-colors whitespace-nowrap"
                >
                  读取消息
                </button>
              </div>
              {inputError && <p className="text-sm text-red-600">{inputError}</p>}
            </div>
          </div>
        ) : (
          <div className="bg-white rounded-lg shadow p-8 flex flex-col items-center gap-6">
            <p className="text-gray-600 text-center">
              消息已创建，把下面 6 位提取码或二维码分享给好友即可。
            </p>
            <div className="text-4xl font-mono font-bold tracking-widest text-gray-900 select-all">
              {code}
            </div>
            <div className="p-4 bg-white border border-gray-200 rounded-lg">
              <QRCodeSVG value={retrieveUrl} size={200} />
            </div>
            <div className="w-full flex flex-col gap-2">
              <button
                type="button"
                onClick={() => handleCopy(code)}
                className="bg-primary text-white px-6 py-2 rounded-md hover:opacity-90 transition-opacity"
              >
                复制提取码
              </button>
              <button
                type="button"
                onClick={() => handleCopy(retrieveUrl)}
                className="bg-gray-200 text-gray-700 px-6 py-2 rounded-md hover:bg-gray-300 transition-colors"
              >
                复制提取链接
              </button>
              <button
                type="button"
                onClick={() => {
                  setCode('');
                  setMessage('');
                  setCopyTip('');
                }}
                className="text-gray-500 hover:text-gray-700 transition-colors py-1"
              >
                再创建一条
              </button>
            </div>
            <p className="text-xs text-gray-400 text-center">
              {oneTime
                ? '好友打开后消息将自动销毁。'
                : `好友可在 ${formatDuration(duration)} 内打开读取。`}
            </p>
            {copyTip && <p className="text-sm text-primary">{copyTip}</p>}
          </div>
        )}
      </div>
    </div>
  );
};

export default OnlineMessage;
