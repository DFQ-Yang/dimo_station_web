/**
 * 文件传输：选择本地文件（≤20MB）上传到 R2，生成提取码 / 分享链接 / 二维码。
 *
 * 后端接口：
 *   POST /api/file-transfer/upload
 *     JSON: { fileName, fileSize, fileType } → { code, uploadURL }
 *   PUT <uploadURL>  Header: Content-Type，Body: 文件二进制
 *   POST /api/file-transfer/upload/:code/complete  上传成功后主动通知，无需轮询
 *   GET  /api/file-transfer/:code → { fileName, fileSize, fileType }
 *   GET  /api/file-transfer/:code/download → { downloadURL }
 *
 * 所有文件统一 24 小时后自动删除。
 */
import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import { AlertTriangle, Download, FileUp, Link2, Lock, ShieldCheck, UploadCloud } from 'lucide-react';

const API_BASE = '/api/file-transfer';
const MAX_FILE_SIZE = 20 * 1024 * 1024; // 20MB

interface FileInfo {
  fileName: string;
  fileSize: number;
  fileType?: string;
}


function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

const FileTransfer = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const viewCode = searchParams.get('code'); // 带 code 即为「下载文件」模式

  // —— 上传模式状态 ——
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [code, setCode] = useState('');

  const [error, setError] = useState('');
  const [dragOver, setDragOver] = useState(false);
  const [copyTip, setCopyTip] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  // —— 下载模式状态 ——
  const [viewInfo, setViewInfo] = useState<FileInfo | null>(null);
  const [viewError, setViewError] = useState('');
  const [viewPending, setViewPending] = useState(false);
  const [viewLoading, setViewLoading] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [acknowledged, setAcknowledged] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState('');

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
    navigate(`/apps/file-transfer?code=${encodeURIComponent(trimmed)}`);
  };

  // 下载模式：只查询一次；若上传方还没通知完成，让用户手动刷新而不是定时轮询
  useEffect(() => {
    if (!viewCode) return;
    let cancelled = false;
    const fetchInfo = async () => {
      setViewLoading(true);
      setViewError('');
      setViewPending(false);
      setViewInfo(null);
      try {
        const res = await fetch(`${API_BASE}/${encodeURIComponent(viewCode)}`);
        if (res.status === 404) {
          const data = await res.json().catch(() => ({}));
          if (data.pending) {
            if (!cancelled) setViewPending(true);
          } else {
            setViewError('文件不存在，或已超过 24 小时被自动删除');
          }
          return;
        }
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          setViewError(data.error || data.message || '查询文件失败');
          return;
        }
        if (!cancelled) setViewInfo(await res.json());
      } catch {
        setViewError('网络错误，请稍后重试');
      } finally {
        if (!cancelled) setViewLoading(false);
      }
    };
    fetchInfo();
    return () => { cancelled = true; };
  }, [viewCode, refreshKey]);

  const handleDownload = async () => {
    if (!viewCode || !acknowledged) return;
    setDownloading(true);
    setDownloadError('');
    try {
      const res = await fetch(`${API_BASE}/${encodeURIComponent(viewCode)}/download`);
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.downloadURL) {
        throw new Error(data.error || '获取下载地址失败，请稍后重试');
      }
      window.location.href = data.downloadURL as string;
    } catch (err) {
      setDownloadError(err instanceof Error ? err.message : '获取下载地址失败');
    } finally {
      setDownloading(false);
    }
  };


  const chooseFile = (file: File | undefined) => {
    if (!file) return;
    if (file.size > MAX_FILE_SIZE) {
      setError(`文件不能超过 20MB（当前 ${formatFileSize(file.size)}）`);
      setSelectedFile(null);
      return;
    }
    setError('');
    setCode('');
    setSelectedFile(file);
  };

  const handleUpload = async () => {
    if (!selectedFile) {
      setError('请先选择要上传的文件');
      return;
    }
    setUploading(true);
    setError('');

    // 签名 URL 绑定了 Content-Type，上传时必须用同一个值
    const contentType = selectedFile.type || 'application/octet-stream';

    try {
      // 1. 提交文件信息给后端校验，换取提取码和上传签名地址
      const prepareRes = await fetch(`${API_BASE}/upload`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fileName: selectedFile.name,
          fileSize: selectedFile.size,
          fileType: contentType,
        }),
      });
      if (!prepareRes.ok) {
        const data = await prepareRes.json().catch(() => ({}));
        throw new Error(String(data.error || data.message) || '文件校验失败，请稍后重试');
      }
      const data = await prepareRes.json() as { code?: string; uploadURL?: string; uploadUrl?: string };
      const uploadUrl = data.uploadURL || data.uploadUrl;
      if (!uploadUrl || !data.code) {
        throw new Error('后端未返回上传地址或提取码');
      }
      const fileCode = String(data.code);

      // 2. 把文件二进制直接 PUT 到签名地址
      const uploadRes = await fetch(uploadUrl, {
        method: 'PUT',
        headers: { 'Content-Type': contentType },
        body: selectedFile,
      });
      if (!uploadRes.ok) {
        throw new Error('文件上传失败，请稍后重试');
      }

      // 3. 主动通知后端上传已完成，下载方一次查询即可拿到信息，无需轮询
      const completeRes = await fetch(`${API_BASE}/upload/${encodeURIComponent(fileCode)}/complete`, {
        method: 'POST',
      });
      if (!completeRes.ok) {
        throw new Error('文件已上传，但确认状态失败，请稍后凭提取码查看');
      }

      setCode(fileCode);
    } catch (err) {
      setError(err instanceof Error ? err.message : '网络错误，请稍后重试');
    } finally {
      setUploading(false);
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

  const shareUrl = code
    ? `${window.location.origin}/apps/file-transfer?code=${code}`
    : '';

  // —— 下载模式视图 ——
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
            <h1 className="text-3xl font-bold text-gray-900">文件传输</h1>
          </div>
          <div className="card p-6 sm:p-8 flex flex-col gap-6">
            <div className="flex gap-3 p-4 rounded-lg bg-amber-50 border border-amber-200">
              <AlertTriangle size={20} className="text-amber-600 shrink-0 mt-0.5" />
              <div className="text-sm text-amber-900 space-y-1 text-left">
                <p className="font-semibold">下载前请确认文件来源可信</p>
                <p>
                  本站不对文件内容做安全检测，文件可能包含恶意代码。请勿运行来源不明的程序或脚本，
                  下载后建议先进行病毒扫描，也不要在可疑文件中输入账号密码等敏感信息。
                </p>
              </div>
            </div>

            {viewLoading && <p className="text-gray-500">正在查询文件…</p>}
            {viewError && <p className="text-red-600 text-center">{viewError}</p>}
            {viewPending && (
              <div className="flex flex-col items-center gap-3 py-2">
                <p className="text-sm text-gray-600">文件还在确认上传完成，请稍后重试。</p>
                <button
                  type="button"
                  onClick={() => setRefreshKey((key) => key + 1)}
                  className="btn-secondary"
                >
                  手动刷新
                </button>
              </div>
            )}
            {viewInfo && (
              <div className="flex flex-col items-center gap-5 text-center">
                <div className="inline-flex items-center justify-center w-16 h-16 bg-blue-50 rounded-full">
                  <FileUp size={32} className="text-primary" />
                </div>
                <div>
                  <p className="text-xl font-semibold text-gray-900 break-all">{viewInfo.fileName}</p>
                  <p className="text-sm text-gray-500 mt-1">{formatFileSize(viewInfo.fileSize)}</p>
                </div>
                <label className="w-full flex items-start gap-3 p-4 text-left rounded-lg border border-gray-200 bg-gray-50 cursor-pointer hover:border-primary transition-colors duration-200">
                  <input
                    type="checkbox"
                    checked={acknowledged}
                    onChange={(e) => setAcknowledged(e.target.checked)}
                    className="mt-0.5 w-4 h-4 accent-primary"
                  />
                  <span className="flex items-center gap-2 text-sm text-gray-700">
                    <ShieldCheck size={16} className="text-primary shrink-0" />
                    我已了解上述风险，并确认该文件来源可信。
                  </span>
                </label>
                <button
                  type="button"
                  onClick={handleDownload}
                  disabled={!acknowledged || downloading}
                  className="btn-primary inline-flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <Download size={18} />
                  {downloading ? '正在获取下载地址…' : '确认并下载文件'}
                </button>
                {downloadError && <p className="text-sm text-red-600">{downloadError}</p>}
                <p className="text-xs text-gray-400">文件将在上传后 24 小时自动删除，过期后无法再下载。</p>
              </div>
            )}
            <button
              type="button"
              onClick={() => {
                setInputCode('');
                setInputError('');
                navigate('/apps/file-transfer');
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

  // —— 上传模式视图 ——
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
          <h1 className="text-3xl font-bold text-gray-900">文件传输</h1>
        </div>

        {!code ? (
          <div className="card p-8 flex flex-col gap-6">
            <div
              className={`border-2 border-dashed rounded-lg p-10 text-center cursor-pointer transition-colors duration-200 ${
                dragOver ? 'border-primary bg-blue-50' : 'border-gray-300 hover:border-primary'
              }`}
              onClick={() => fileInputRef.current?.click()}
              onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOver(false);
                chooseFile(e.dataTransfer.files[0]);
              }}
            >
              <input
                ref={fileInputRef}
                type="file"
                className="hidden"
                onChange={(e) => chooseFile(e.target.files?.[0])}
              />
              <UploadCloud size={40} className="text-primary mx-auto mb-3" />
              <p className="text-lg text-gray-700">点击选择文件，或拖拽文件到此处</p>
              <p className="text-sm text-gray-500 mt-1">单个文件最大 20MB</p>
            </div>

            {selectedFile && (
              <div className="p-4 bg-gray-50 rounded-lg flex items-center justify-between">
                <div className="flex items-center gap-3 min-w-0">
                  <FileUp size={20} className="text-primary shrink-0" />
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-gray-900 truncate">{selectedFile.name}</p>
                    <p className="text-xs text-gray-500">{formatFileSize(selectedFile.size)}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedFile(null)}
                  className="text-sm text-gray-500 hover:text-red-500"
                >
                  移除
                </button>
              </div>
            )}

            <div className="p-4 bg-blue-50 rounded-lg text-sm text-gray-700 flex items-start gap-2">
              <Lock size={16} className="text-primary shrink-0 mt-0.5" />
              <span>所有文件统一在上传后 24 小时自动删除，请在过期前下载。</span>
            </div>


            {error && <p className="text-sm text-red-600">{error}</p>}

            {uploading && (
              <div>
                <div className="w-full bg-gray-200 rounded-full h-2 overflow-hidden">
                  <div className="w-full h-2 rounded-full bg-primary animate-pulse" />
                </div>
                <p className="text-sm text-gray-500 mt-1 text-center">上传中，请稍候…</p>
              </div>
            )}


            <button
              type="button"
              onClick={handleUpload}
              disabled={!selectedFile || uploading}
              className="btn-primary disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {uploading ? '上传中…' : '上传并生成提取码'}
            </button>

            <div className="border-t border-gray-200 pt-6 flex flex-col gap-3">
              <p className="text-sm font-medium text-gray-800">已经有提取码？直接查看或下载文件</p>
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
                  className="btn-secondary whitespace-nowrap"
                >
                  查看文件
                </button>
              </div>
              {inputError && <p className="text-sm text-red-600">{inputError}</p>}
            </div>
          </div>
        ) : (
          <div className="card p-8 flex flex-col items-center gap-6">
            <p className="text-gray-600 text-center">
              文件上传成功，把下面的提取码、链接或二维码分享给好友即可。
            </p>
            <div className="text-4xl font-mono font-bold tracking-widest text-gray-900 select-all">
              {code}
            </div>
            <div className="flex flex-col items-center gap-2">
              <div className="p-4 bg-white border border-gray-200 rounded-lg">
                <QRCodeSVG value={shareUrl} size={200} />
              </div>
              <p className="text-xs text-gray-500">扫码打开本站提取页面</p>
            </div>
            <p className="w-full text-xs text-gray-500 break-all text-center select-all">{shareUrl}</p>
            <div className="w-full flex flex-col gap-2">
              <button
                type="button"
                onClick={() => handleCopy(code)}
                className="btn-primary"
              >
                复制提取码
              </button>
              <button
                type="button"
                onClick={() => handleCopy(shareUrl)}
                className="btn-secondary inline-flex items-center justify-center gap-2"
              >
                <Link2 size={16} />
                复制分享链接
              </button>
              <button
                type="button"
                onClick={() => {
                  setCode('');
                  setSelectedFile(null);
                  setError('');

                  setCopyTip('');
                }}
                className="text-gray-500 hover:text-gray-700 transition-colors py-1"
              >
                再传一个文件
              </button>
            </div>
            <p className="text-xs text-gray-400 text-center">
              文件将在上传后 24 小时自动删除，好友可在此期间重复下载。
            </p>

            {copyTip && <p className="text-sm text-primary">{copyTip}</p>}
          </div>
        )}
      </div>
    </div>
  );
};

export default FileTransfer;
