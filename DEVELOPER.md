# napcat-plugin-autobubble 开发者文档

面向改源码和做部署的人 普通使用者看 [README.md](README.md)

## 构建

没有构建步骤 纯 ESM 源码 改完放进插件目录重启 NapCat 即可

## 测试

```bash
node --check index.mjs
node --test
```

用例在 `test/lib.test.mjs` 只用 `node:test` 和 `node:assert` 不引第三方依赖 CI 在 `.github/workflows/ci.yml` push 和 PR 都会跑

## 目录

| 文件 | 说明 |
| --- | --- |
| `index.mjs` | 插件入口 生命周期函数与定时器 |
| `lib.mjs` | 纯函数 时间解析 列表拆分 随机取语句 配置归一化 |
| `test/lib.test.mjs` | `node:test` 用例 |
| `deploy/napcat.service` | systemd 单元 |
| `deploy/start_napcat.sh` | screen 方式启动 |
| `deploy/stop_napcat.sh` | 停止 NapCat |
| `deploy/patch_allowlist.py` | 把插件 ID 加入官方白名单 |

## 部署

四个部署文件统一从 `NAPCAT_HOME` 取 NapCat 目录 默认 `/root/Napcat/opt/QQ` 换目录只改一个地方

### systemd

```bash
sudo cp deploy/napcat.service /etc/systemd/system/napcat.service
sudo systemctl daemon-reload
sudo systemctl enable --now napcat
```

`napcat.service` 里 `Environment=NAPCAT_HOME=/root/Napcat/opt/QQ` 是唯一需要改的路径 `-q YOUR_QQ_ID` 换成机器人 QQ 号

注意 systemd 只在 `ExecStart` 里展开 `${}` 不支持在 `WorkingDirectory` 里用变量 所以单元里没写 `WorkingDirectory` 而是让 `ExecStart` 的 `sh -c` 先 `cd` 到 `${NAPCAT_HOME}` 再 `exec` 启动

### screen

```bash
NAPCAT_HOME=/opt/QQ bash deploy/start_napcat.sh
NAPCAT_HOME=/opt/QQ bash deploy/stop_napcat.sh
```

不设 `NAPCAT_HOME` 就用默认目录

### 白名单

NapCat 4.x 的插件加载器有官方白名单校验 非白名单插件会被拒绝并打印

```
[PluginLoader] Rejected napcat-plugin-autobubble: not in official plugin whitelist
```

白名单位于 `napcat.mjs` 中的 `_me = new Set([...])` 用脚本把自己的插件 ID 加进去

```bash
python3 deploy/patch_allowlist.py /opt/QQ
# 或者走环境变量
NAPCAT_HOME=/opt/QQ python3 deploy/patch_allowlist.py
```

第一个参数优先 其次是 `NAPCAT_HOME` 都没有才用默认目录 脚本会先备份成 `napcat.mjs.bak` 升级 NapCat 会覆盖修改 需要重新执行

## 生命周期

插件导出 NapCat 的 `PluginModule` 生命周期函数

- `plugin_init` 读取配置并启动定时检查
- `plugin_get_config` / `plugin_set_config` 读写配置
- `plugin_on_config_change` 在界面单字段变更时同步内存状态
- `plugin_cleanup` 清理定时器

发送消息通过 `ctx.actions.call('send_msg', params, ctx.adapterName, ctx.pluginManager.config)` 调用 OneBot 11 接口

## License

MIT 雾雨卢本伟
