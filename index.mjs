import fs from 'node:fs';
import path from 'node:path';
import {
  DEFAULT_CONFIG,
  normalize,
  splitList,
  pickMessage,
  normalizeTime,
  findInvalidTimes,
  todayKey
} from './lib.mjs';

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
    // 手动改坏了 JSON 或读盘失败时会到这里 回落默认值继续跑 别让插件整个加载失败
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
    // 目录没有写权限或磁盘满时写盘失败 只告警 不能打断 WebUI 的配置热更新
    if (ctxRef) ctxRef.logger.warn(`自动冒泡配置保存失败: ${e}`);
  }
}

async function sendTo(groupId, text) {
  const params = { message: text, message_type: 'group', group_id: String(groupId) };
  try {
    await ctxRef.actions.call('send_msg', params, ctxRef.adapterName, ctxRef.pluginManager.config);
    ctxRef.logger.info(`自动冒泡已发送到群 ${groupId}: ${text}`);
  } catch (e) {
    // 群号不存在 机器人已被踢 或消息被风控拦下都会走到这里 记 error 后继续发下一个群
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
    const text = pickMessage(config.messages);
    if (!text) continue;
    await sendTo(g, text);
  }
}

// fireNow 内部已兜住发送失败 这里接的只是语句池解析之类的意外抛错 记日志免得定时器里静默丢异常
function onFireError(e) {
  ctxRef.logger.error(`自动冒泡发送异常: ${e}`);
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
    // 还没扫码登录时 get_login_info 会抛或返回空 user_id 属于正常等待 等下一轮重试
    ctxRef.logger.debug(`启动通知等待登录中: ${e}`);
  }
}

function warnInvalidTimes() {
  const bad = findInvalidTimes(config.times);
  if (bad.length) ctxRef.logger.warn(`自动冒泡时间点非法已忽略: ${bad.join(' ')}`);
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
  // 保存时已经 warn 过非法时间点 这里直接过滤掉 越界值本来也永远匹配不上
  const times = splitList(config.times).map(normalizeTime).filter(Boolean);

  for (const t of times) {
    if (t !== current) continue;
    const key = `${day} ${t}`;
    if (fired.has(key)) continue;
    fired.add(key);
    const jitter = Math.floor(Math.random() * (config.jitterSeconds + 1)) * 1000;
    if (jitter > 0) {
      const id = setTimeout(() => {
        onceTimers.delete(id);
        fireNow().catch(onFireError);
      }, jitter);
      onceTimers.add(id);
    } else {
      fireNow().catch(onFireError);
    }
  }
}

function start() {
  stop();
  // 20 秒轮询 分钟级时间点最坏晚 20 秒触发 比 60 秒准 又不至于秒级空转
  timer = setInterval(check, 20000);
  if (!notified && config.startupNotify) {
    notifyStartup().catch(() => {});
    // 15 秒重试一次 等扫码登录完成拿到 user_id 发送后立即清掉 避免一直在后台轮询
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
  warnInvalidTimes();
  start();
  ctx.logger.info('自动冒泡配置已更新');
};

export const plugin_on_config_change = async (ctx, ui, key, value) => {
  ctxRef = ctx;
  const next = { ...config };
  next[key] = value;
  config = normalize(next);
  saveConfig();
  warnInvalidTimes();
  start();
};
