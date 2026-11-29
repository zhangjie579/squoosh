import { h, Component } from 'preact';
import { builtinDecode } from '../util';
import WorkerBridge from '../worker-bridge';
import * as mozjpeg from 'features/encoders/mozJPEG/client';
import * as mozjpegMeta from 'features/encoders/mozJPEG/shared/meta';
import * as oxipng from 'features/encoders/oxiPNG/client';
import * as oxipngMeta from 'features/encoders/oxiPNG/shared/meta';
import * as webp from 'features/encoders/webP/client';
import * as webpMeta from 'features/encoders/webP/shared/meta';
import * as style from './style.css';
import 'add-css:./style.css';

type Format = 'same' | 'jpeg' | 'png' | 'webp';
type Directory = any;
type FileEntry = { path: string[]; handle: any };

const imageExtensions = /\.(jpe?g|png|webp|avif|gif|bmp)$/i;

interface Props { onBack: () => void }
interface State {
  source?: Directory;
  destination?: Directory;
  format: Format;
  running: boolean;
  done: number;
  total: number;
  failed: string[];
  originalBytes: number;
  outputBytes: number;
  message: string;
}

async function listImages(directory: Directory, path: string[] = []): Promise<FileEntry[]> {
  const entries: FileEntry[] = [];
  for await (const handle of directory.values()) {
    if (handle.kind === 'directory') {
      entries.push(...await listImages(handle, [...path, handle.name]));
    } else if (imageExtensions.test(handle.name) && !/_squoosh\.[^.]+$/i.test(handle.name)) {
      entries.push({ path, handle });
    }
  }
  return entries.sort((a, b) =>
    [...a.path, a.handle.name].join('/').localeCompare([...b.path, b.handle.name].join('/')),
  );
}

function targetFormat(format: Format, name: string): Exclude<Format, 'same'> {
  if (format !== 'same') return format;
  if (/\.jpe?g$/i.test(name)) return 'jpeg';
  if (/\.png$/i.test(name)) return 'png';
  return 'webp';
}

export default class Batch extends Component<Props, State> {
  state: State = {
    format: 'same', running: false, done: 0, total: 0,
    failed: [], originalBytes: 0, outputBytes: 0, message: '',
  };
  private cancelled = false;

  private pick = async (key: 'source' | 'destination') => {
    try {
      const directory = await (window as any).showDirectoryPicker({ mode: key === 'destination' ? 'readwrite' : 'read' });
      this.setState({ [key]: directory, message: '' } as any);
    } catch (error) {
      if ((error as Error).name !== 'AbortError') {
        this.setState({ message: '无法打开目录。请在应用中允许目录访问。' });
      }
    }
  };

  private run = async () => {
    const { source, destination, format } = this.state;
    if (!source || !destination) return;
    if (await source.isSameEntry(destination)) {
      this.setState({ message: '请选择不同的输入和输出目录。' });
      return;
    }
    this.cancelled = false;
    this.setState({ running: true, done: 0, total: 0, failed: [], originalBytes: 0, outputBytes: 0, message: '正在扫描图片…' });
    const bridge = new WorkerBridge();
    const signal = new AbortController().signal;
    let done = 0, originalBytes = 0, outputBytes = 0;
    const failed: string[] = [];
    try {
      const entries = await listImages(source);
      this.setState({ total: entries.length, message: entries.length ? '正在压缩…' : '目录中没有可处理的图片。' });
      for (const entry of entries) {
        if (this.cancelled) break;
        const relativeName = [...entry.path, entry.handle.name].join('/');
        try {
          const file: File = await entry.handle.getFile();
          const data = await builtinDecode(signal, file);
          const outputFormat = targetFormat(format, file.name);
          const codec = outputFormat === 'jpeg' ? mozjpeg : outputFormat === 'png' ? oxipng : webp;
          const meta = outputFormat === 'jpeg' ? mozjpegMeta : outputFormat === 'png' ? oxipngMeta : webpMeta;
          const bytes = await codec.encode(signal, bridge, data, meta.defaultOptions as any);
          // Re-encoding an already optimized image can make it larger.
          const sameType = (outputFormat === 'jpeg' && /\.jpe?g$/i.test(file.name)) ||
            (outputFormat === 'png' && /\.png$/i.test(file.name)) ||
            (outputFormat === 'webp' && /\.webp$/i.test(file.name));
          const result = format === 'same' && sameType && file.size <= bytes.byteLength ? file : bytes;
          let outputDir = destination;
          for (const segment of entry.path) outputDir = await outputDir.getDirectoryHandle(segment, { create: true });
          const outputName = file.name.replace(/\.[^.]+$/, '') + '_squoosh.' + meta.extension;
          const output = await outputDir.getFileHandle(outputName, { create: true });
          const writer = await output.createWritable();
          try { await writer.write(result); await writer.close(); }
          catch (error) { await writer.abort(); throw error; }
          originalBytes += file.size;
          outputBytes += result instanceof File ? result.size : result.byteLength;
        } catch (error) {
          failed.push(`${relativeName}: ${(error as Error).message || String(error)}`);
        }
        done++;
        this.setState({ done, originalBytes, outputBytes, failed: [...failed], message: `${done}/${entries.length} 张已处理` });
      }
      this.setState({ message: this.cancelled ? '已停止' : `完成：成功 ${done - failed.length} 张，失败 ${failed.length} 张。` });
    } catch (error) {
      this.setState({ message: `处理失败：${(error as Error).message || String(error)}` });
    } finally {
      this.setState({ running: false });
    }
  };

  render({ onBack }: Props, state: State) {
    const { source, destination, format, running, done, total, failed, originalBytes, outputBytes, message } = state;
    return <main class={style.page}>
      <button class={style.back} onClick={onBack}>← 返回单张压缩</button>
      <section class={style.card}>
        <h1>批量压缩目录</h1>
        <p>递归处理目录内的图片，保留子目录结构，输出文件名加 _squoosh。图片只在本机处理。</p>
        <div class={style.row}>
          <button disabled={running} onClick={() => this.pick('source')}>选择图片目录</button>
          <span>{source ? source.name : '未选择'}</span>
        </div>
        <div class={style.row}>
          <button disabled={running} onClick={() => this.pick('destination')}>选择输出目录</button>
          <span>{destination ? destination.name : '未选择'}</span>
        </div>
        <label class={style.format}>输出格式
          <select disabled={running} value={format} onChange={(event) => this.setState({ format: (event.currentTarget as HTMLSelectElement).value as Format })}>
            <option value="same">保持 JPEG / PNG / WebP；其他转 WebP</option>
            <option value="jpeg">全部转 JPEG (MozJPEG)</option>
            <option value="png">全部转 PNG (OxiPNG)</option>
            <option value="webp">全部转 WebP</option>
          </select>
        </label>
        <p class={style.note}>支持 JPG、PNG、WebP、AVIF、GIF 和 BMP。动画 GIF / WebP 仅处理首帧。保持格式时，压缩后若更大则保留原文件内容。</p>
        <div class={style.actions}>
          <button class={style.primary} disabled={!source || !destination || running} onClick={this.run}>开始压缩</button>
          {running && <button onClick={() => { this.cancelled = true; }}>处理完当前图片后停止</button>}
        </div>
        <p role="status">{message}</p>
        {total > 0 && <progress value={done} max={total} />}
        {done > 0 && <p>原始 {(originalBytes / 1024 / 1024).toFixed(2)} MB → 输出 {(outputBytes / 1024 / 1024).toFixed(2)} MB</p>}
        {failed.length > 0 && <details><summary>失败文件（{failed.length}）</summary><ul>{failed.map((error) => <li>{error}</li>)}</ul></details>}
      </section>
    </main>;
  }
}
