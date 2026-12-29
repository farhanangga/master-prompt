/** ambil semua halaman dari endpoint daftar (maksimal 50 per halaman) */
export async function all<T>(path: string) {
  const out: T[] = [];
  const join = path.includes('?') ? '&' : '?';
  for (let offset = 0; offset < 2000; offset += 50) {
    const { data, error } = await api<T[]>(`${path}${join}limit=50&offset=${offset}`);
    if (error) return { data: out, error };
    out.push(...data);
    if (data.length < 50) break;
  }
  return { data: out, error: '' };
}

// Satu pintu untuk memanggil backend Go. error kosong berarti berhasil.
export async function api<T = unknown>(path: string, method = 'GET', body?: unknown) {
  try {
    const form = body instanceof FormData;
    const res = await fetch('/api' + path, {
      method,
      headers: body && !form ? { 'Content-Type': 'application/json' } : undefined,
      body: form ? body : body ? JSON.stringify(body) : undefined,
    });
    const data = await res.json().catch(() => null);
    const error = res.ok ? '' : ((data?.error as string) ?? 'The server cannot be reached. Try again.');
    return { status: res.status, data: data as T, error };
  } catch {
    return { status: 0, data: null as T, error: 'The server cannot be reached. Try again.' };
  }
}
