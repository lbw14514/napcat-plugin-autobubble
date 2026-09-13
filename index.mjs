import fs from 'node:fs';
import path from 'node:path';

const DEFAULT_CONFIG = {
  enabled: true,
  groups: '',
  times: '09:00,12:00,18:00',
  messages: '冒个泡',
  jitterSeconds: 0,
  startupNotify: true,
  startupMessage: '服务已启动'
};

export const plugin_config_ui = [
  { key: 'enabled', type: 'boolean', label: '启用自动冒泡', default: true, description: '总开关，关闭后不再定时发言' },
  { key: 'groups', type: 'string', label: '目标群号', default: '', description: '多个群号用英文逗号分隔', placeholder: '123456789,987654321' },
  { key: 'times', type: 'string', label: '发言时间点', default: '09:00,12:00,18:00', description: '24 小时制 HH:MM，多个用英文逗号分隔', placeholder: '09:00,12:00,18:00' },
  { key: 'messages', type: 'text', label: '语句池', default: '冒个泡', description: '每行一条，随机抽取一条发送' },
  { key: 'jitterSeconds', type: 'number', label: '随机延迟（秒）', default: 0, description: '0 表示准点发送' },
  { key: 'startupNotify', type: 'boolean', label: '登录后给自己发通知', default: true, description: '账号登录成功后，向自己发送一条私聊消息' },
  { key: 'startupMessage', type: 'string', label: '启动通知内容', default: '服务已启动', description: '登录后发送给自己的私聊内容' }
];

let ctxRef = null;
let config = { ...DEFAULT_CONFIG };
let timer = null;
let loginTimer = null;
let notified = false;
let onceTimers = new Set();
let fired = new Set();
let firedDay = '';

function todayKey() {
  const d = new Date();
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

function normalize(raw) {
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

function configFile() {
  if (ctxRef && ctxRef.configPath) return ctxRef.configPath;
  return path.join(process.cwd(), 'autobubble.json');
}

function loadConfig() {
  try {
    const file = configFile();
    if (fs.existsSync(file)) {
      config = normalize(JSON.parse(fs.readFileSync(file, 'utf-8')));
    } else {
      config = { ...DEFAULT_CONFIG };
      saveConfig();
    }
  } catch (e) {
    config = { ...DEFAULT_CONFIG };
  }
  return config;
}

function saveConfig() {
  try {
    const file = configFile();
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify(config, null, 2), 'utf-8');
  } catch (e) {
    if (ctxRef) ctxRef.logger.warn(`自动冒泡配置保存失败: ${e}`);
  }
}

function splitList(value) {
  return String(value || '')
    .split(/[\n,，、;；\s]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function pickMessage() {
  const list = String(config.messages || '')
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (!list.length) return '';
  return list[Math.floor(Math.random() * list.length)];
}

async function sendTo(groupId, text) {
  const params = { message: text, message_type: 'group', group_id: String(groupId) };
  try {
    await ctxRef.actions.call('send_msg', params, ctxRef.adapterName, ctxRef.pluginManager.config);
    ctxRef.logger.info(`自动冒泡已发送到群 ${groupId}: ${text}`);
  } catch (e) {
    ctxRef.logger.error(`自动冒泡发送到群 ${groupId} 失败: ${e}`);
  }
}

async function fireNow() {
  const groups = splitList(config.groups);
  if (!groups.length) {
    ctxRef.logger.warn('自动冒泡未配置目标群号');
    return;
  }
  for (const g of groups) {
    const text = pickMessage();
    if (!text) continue;
    await sendTo(g, text);
  }
}

async function notifyStartup() {
  if (notified || !config.startupNotify) return;
  try {
    const info = await ctxRef.actions.call('get_login_info', {}, ctxRef.adapterName, ctxRef.pluginManager.config);
    const uid = info && info.user_id ? String(info.user_id) : '';
    if (!uid) return;
    notified = true;
    if (loginTimer) {
      clearInterval(loginTimer);
      loginTimer = null;
    }
    const text = config.startupMessage || DEFAULT_CONFIG.startupMessage;
    await ctxRef.actions.call(
      'send_msg',
      { message: text, message_type: 'private', user_id: uid },
      ctxRef.adapterName,
      ctxRef.pluginManager.config
    );
    ctxRef.logger.info(`启动通知已发送给自己(${uid}): ${text}`);
  } catch (e) {
    ctxRef.logger.debug(`启动通知等待登录中: ${e}`);
  }
}

function check() {
  if (!ctxRef) return;
  if (!config.enabled) return;

  const day = todayKey();
  if (day !== firedDay) {
    firedDay = day;
    fired.clear();
  }

  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const current = `${hh}:${mm}`;
  const times = splitList(config.times).filter((t) => /^\d{1,2}:\d{2}$/.test(t));

  for (const t of times) {
    const parts = t.split(':');
    const norm = `${parts[0].padStart(2, '0')}:${parts[1]}`;
    if (norm !== current) continue;
    const key = `${day} ${norm}`;
    if (fired.has(key)) continue;
    fired.add(key);
    const jitter = Math.floor(Math.random() * (config.jitterSeconds + 1)) * 1000;
    if (jitter > 0) {
      const id = setTimeout(() => {
        onceTimers.delete(id);
        fireNow().catch(() => {});
      }, jitter);
      onceTimers.add(id);
    } else {
      fireNow().catch(() => {});
    }
  }
}

function start() {
  stop();
  timer = setInterval(check, 20000);
  if (!notified && config.startupNotify) {
    notifyStartup().catch(() => {});
    loginTimer = setInterval(() => {
      notifyStartup().catch(() => {});
    }, 15000);
  }
}

function stop() {
  if (timer) {
    clearInterval(timer);
    timer = null;
  }
  if (loginTimer) {
    clearInterval(loginTimer);
    loginTimer = null;
  }
  for (const id of onceTimers) clearTimeout(id);
  onceTimers.clear();
}

export const plugin_init = async (ctx) => {
  ctxRef = ctx;
  loadConfig();
  start();
  ctx.logger.info('自动冒泡插件已加载');
};

export const plugin_cleanup = async () => {
  stop();
};

export const plugin_get_config = async () => loadConfig();

export const plugin_set_config = async (ctx, cfg) => {
  ctxRef = ctx;
  config = normalize(cfg);
  saveConfig();
  start();
  ctx.logger.info('自动冒泡配置已更新');
};

export const plugin_on_config_change = async (ctx, ui, key, value) => {
  ctxRef = ctx;
  const next = { ...config };
  next[key] = value;
  config = normalize(next);
  saveConfig();
  start();
};
