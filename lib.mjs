export const DEFAULT_CONFIG = {
  enabled: true,
  groups: '',
  times: '09:00,12:00,18:00',
  messages: '冒个泡',
  jitterSeconds: 0,
  startupNotify: true,
  startupMessage: '服务已启动'
};

export function todayKey(now = new Date()) {
  return `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;
}

export function normalize(raw) {
  const out = { ...DEFAULT_CONFIG };
  if (raw && typeof raw === 'object') {
    if (typeof raw.enabled === 'boolean') out.enabled = raw.enabled;
    if (typeof raw.groups === 'string') out.groups = raw.groups;
    if (typeof raw.times === 'string') out.times = raw.times;
    if (typeof raw.messages === 'string') out.messages = raw.messages;
    if (typeof raw.startupNotify === 'boolean') out.startupNotify = raw.startupNotify;
    if (typeof raw.startupMessage === 'string') out.startupMessage = raw.startupMessage;
    const j = Number(raw.jitterSeconds);
    if (Number.isFinite(j) && j >= 0) out.jitterSeconds = j;
  }
  return out;
}

export function splitList(value) {
  return String(value || '')
    .split(/[\n,，、;；\s]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function pickMessage(messages, random = Math.random) {
  const list = String(messages || '')
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (!list.length) return '';
  return list[Math.floor(random() * list.length)];
}

// 只认 HH:MM 且时 0-23 分 0-59 越界返回 null 让调用方决定是忽略还是告警
export function normalizeTime(value) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(value).trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h > 23 || min > 59) return null;
  return `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
}

export function findInvalidTimes(value) {
  return splitList(value).filter((t) => normalizeTime(t) === null);
}
