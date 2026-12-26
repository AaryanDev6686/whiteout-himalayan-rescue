interface Adapter {
  isFallbackAdapter?: boolean;
  info?: { vendor?: string; architecture?: string; device?: string; description?: string; isFallbackAdapter?: boolean };
  limits: { maxTextureDimension2D: number; maxBindGroups: number };
}
interface GPUAccess { requestAdapter(options: { powerPreference: string }): Promise<Adapter | null> }
export async function checkGPU(): Promise<{ ok: boolean; detail: string }> {
  if (!window.isSecureContext) return { ok: false, detail: 'WebGPU requires a secure context. Open the local server at http://127.0.0.1:5173.' };
  const gpu = (navigator as unknown as { gpu?: GPUAccess }).gpu;
  if (!gpu) return { ok: false, detail: 'This browser does not expose WebGPU. Use a current desktop Chrome or Edge.' };
  try {
    const adapter = await Promise.race([
      gpu.requestAdapter({ powerPreference: 'high-performance' }),
      new Promise<null>(resolve => window.setTimeout(() => resolve(null), 15000))
    ]);
    if (!adapter) return { ok: false, detail: 'No WebGPU graphics adapter was available.' };
    if (adapter.isFallbackAdapter || adapter.info?.isFallbackAdapter)
      return { ok: false, detail: 'The browser reported a software fallback adapter. A dedicated GPU is required.' };
    if (adapter.limits.maxTextureDimension2D < 8192 || adapter.limits.maxBindGroups < 4)
      return { ok: false, detail: 'The adapter does not meet the required WebGPU texture or binding limits.' };
    return { ok: true, detail: adapter.info?.description || adapter.info?.vendor || 'WebGPU adapter available' };
  } catch (e) { return { ok: false, detail: 'Adapter request failed. ' + String(e) }; }
}
