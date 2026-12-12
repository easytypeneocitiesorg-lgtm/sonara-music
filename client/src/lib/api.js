const BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/[/]+$/, '');

/** Media URLs from the API are root-relative. When the API lives on another origin, make them absolute. */
const absolutizeMedia = (value) => {
  if (!BASE || value == null) return value;
  if (typeof value === 'string') return value.startsWith('/media/') ? BASE + value : value;
  if (Array.isArray(value)) return value.map(absolutizeMedia);
  if (typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, absolutizeMedia(v)]));
  }
  return value;
};

export class ApiError extends Error {
  constructor(message, status, code) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function request(path, options = {}) {
  const opts = { credentials: BASE ? 'include' : 'same-origin', ...options };
  if (opts.body && !(opts.body instanceof FormData)) {
    opts.headers = { 'Content-Type': 'application/json', ...(opts.headers || {}) };
    if (typeof opts.body !== 'string') opts.body = JSON.stringify(opts.body);
  }
  let res;
  try {
    res = await fetch(BASE + path, opts);
  } catch {
    throw new ApiError('Cannot reach the server. Check that the API is running.', 0, 'network');
  }
  const isJson = (res.headers.get('content-type') || '').includes('application/json');
  const data = isJson ? absolutizeMedia(await res.json().catch(() => ({}))) : {};
  if (!res.ok) {
    throw new ApiError(data.error || `Request failed (${res.status})`, res.status, data.code);
  }
  return data;
}

export const api = {
  get: (path) => request(path),
  post: (path, body) => request(path, { method: 'POST', body }),
  put: (path, body) => request(path, { method: 'PUT', body }),
  patch: (path, body) => request(path, { method: 'PATCH', body }),
  del: (path, body) => request(path, { method: 'DELETE', body }),

  auth: {
    me: () => request('/api/auth/me'),
    login: (email, password) => request('/api/auth/login', { method: 'POST', body: { email, password } }),
    register: (payload) => request('/api/auth/register', { method: 'POST', body: payload }),
    logout: () => request('/api/auth/logout', { method: 'POST' }),
    updateProfile: (payload) => request('/api/auth/me', { method: 'PATCH', body: payload }),
    changePassword: (payload) => request('/api/auth/me/password', { method: 'POST', body: payload }),
  },
  home: () => request('/api/home'),
  explore: () => request('/api/explore'),
  search: (q, type = 'all') => request(`/api/search?q=${encodeURIComponent(q)}&type=${type}`),
  suggestions: (q) => request(`/api/search/suggestions?q=${encodeURIComponent(q)}`),
  searchHistory: () => request('/api/search/history'),
  addSearchHistory: (query) => request('/api/search/history', { method: 'POST', body: { query } }),
  clearSearchHistory: () => request('/api/search/history', { method: 'DELETE' }),
  song: (id) => request(`/api/songs/${id}`),
  lyrics: (id) => request(`/api/songs/${id}/lyrics`),
  saveLyrics: (id, lrc) => request(`/api/songs/${id}/lyrics`, { method: 'POST', body: { lrc } }),
  album: (id) => request(`/api/albums/${id}`),
  artist: (id) => request(`/api/artists/${id}`),
  library: () => request('/api/library'),
  liked: () => request('/api/liked'),
  like: (id) => request(`/api/likes/${id}`, { method: 'PUT' }),
  unlike: (id) => request(`/api/likes/${id}`, { method: 'DELETE' }),
  saveAlbum: (id) => request(`/api/albums/${id}/save`, { method: 'PUT' }),
  unsaveAlbum: (id) => request(`/api/albums/${id}/save`, { method: 'DELETE' }),
  follow: (id) => request(`/api/artists/${id}/follow`, { method: 'PUT' }),
  unfollow: (id) => request(`/api/artists/${id}/follow`, { method: 'DELETE' }),
  playlists: () => request('/api/playlists'),
  playlist: (id) => request(`/api/playlists/${id}`),
  createPlaylist: (payload) => request('/api/playlists', { method: 'POST', body: payload }),
  updatePlaylist: (id, payload) => request(`/api/playlists/${id}`, { method: 'PATCH', body: payload }),
  deletePlaylist: (id) => request(`/api/playlists/${id}`, { method: 'DELETE' }),
  addToPlaylist: (id, songId) => request(`/api/playlists/${id}/tracks`, { method: 'POST', body: { songId } }),
  removeFromPlaylist: (id, songId) => request(`/api/playlists/${id}/tracks/${songId}`, { method: 'DELETE' }),
  reorderPlaylist: (id, songIds) => request(`/api/playlists/${id}/tracks`, { method: 'PUT', body: { songIds } }),
  history: (songId, msPlayed) => request('/api/history', { method: 'POST', body: { songId, msPlayed } }),
  historyList: () => request('/api/history'),
  preferences: () => request('/api/preferences'),
  updatePreferences: (payload) => request('/api/preferences', { method: 'PATCH', body: payload }),
  storage: () => request('/api/storage'),
  providers: () => request('/api/providers'),
  connectProvider: (id) => request(`/api/providers/${id}/connect`, { method: 'POST' }),
  disconnectProvider: (id) => request(`/api/providers/${id}`, { method: 'DELETE' }),
  uploads: () => request('/api/uploads'),
  uploadSong: (formData, onProgress) => new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/uploads');
    xhr.withCredentials = true;
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && onProgress) onProgress(Math.round((e.loaded / e.total) * 100));
    };
    xhr.onload = () => {
      let data = {};
      try { data = JSON.parse(xhr.responseText); } catch { /* noop */ }
      if (xhr.status >= 200 && xhr.status < 300) resolve(data);
      else reject(new ApiError(data.error || 'Upload failed', xhr.status, data.code));
    };
    xhr.onerror = () => reject(new ApiError('Upload failed. Check your connection.', 0, 'network'));
    xhr.send(formData);
  }),
  deleteUpload: (id) => request(`/api/uploads/${id}`, { method: 'DELETE' }),
  deleteAccount: (password) => request('/api/account', { method: 'DELETE', body: { password } }),
};

export const formatTime = (seconds) => {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const s = Math.floor(seconds % 60);
  const m = Math.floor(seconds / 60);
  return `${m}:${String(s).padStart(2, '0')}`;
};

export const formatLongTime = (seconds) => {
  if (!Number.isFinite(seconds) || seconds <= 0) return '0 min';
  const h = Math.floor(seconds / 3600);
  const m = Math.round((seconds % 3600) / 60);
  if (h > 0) return `${h} hr ${m} min`;
  return `${m} min`;
};

export const formatBytes = (bytes) => {
  if (!bytes) return '0 MB';
  const units = ['B', 'KB', 'MB', 'GB'];
  const i = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  return `${(bytes / 1024 ** i).toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
};
