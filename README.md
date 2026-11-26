# napcat-plugin-autobubble

不要使用 他会招致账户封禁
NapCat 插件：定时在指定 QQ 群发送语句池中的随机消息，并在账号登录后向自己发送一条启动通知。所有配置都在 NapCat WebUI 的插件面板里图形化修改，保存即生效。

## 功能

- 每天固定时间点在指定群自动发言，支持多个群、多个时间点
- 语句池按行拆分，每次随机抽取一条
- 可设置随机延迟，避免整点同时发送
- 账号登录后自动向自己发送私聊通知（默认内容「服务已启动」）
- 配置界面由 NapCat WebUI 自动生成，无需手动改文件

## 配置项

| key | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `enabled` | boolean | `true` | 总开关，关闭后不再定时发言 |
| `groups` | string | 空 | 目标群号，多个用英文逗号分隔 |
| `times` | string | `09:00,12:00,18:00` | 发言时间点，24 小时制 `HH:MM`，多个用英文逗号分隔 |
| `messages` | text | `冒个泡` | 语句池，每行一条，随机抽取 |
| `jitterSeconds` | number | `0` | 随机延迟秒数，`0` 表示准点发送 |
| `startupNotify` | boolean | `true` | 登录后是否给自己发通知 |
| `startupMessage` | string | `服务已启动` | 启动通知内容 |

配置文件保存在 NapCat 的插件配置路径（`ctx.configPath`），WebUI 中修改后会自动写回。

## 安装

1. 把本仓库内容放到 NapCat 插件目录：

   ```
   <QQ安装目录>/resources/app/app_launcher/napcat/plugins/napcat-plugin-autobubble/
   ```

   目录内至少需要 `index.mjs` 与 `package.json`。

2. 在 NapCat 的 `config/plugins.json` 中启用插件（否则扫描到也不会加载）：

   ```json
   {
     "napcat-plugin-autobubble": true
   }
   ```

3. 重启 NapCat。

4. 打开 NapCat WebUI，进入「插件管理」，在「自动冒泡」的配置面板里填写群号、时间点、语句池。

## 关于官方插件白名单

NapCat 4.x 的插件加载器有官方白名单校验，非白名单插件会被拒绝并打印：

```
[PluginLoader] Rejected napcat-plugin-autobubble: not in official plugin whitelist
```

白名单位于 `napcat.mjs` 中的 `_me = new Set([...])`。自研插件需要把自己的插件 ID 加进去：

```bash
python3 deploy/patch_allowlist.py
```

该脚本会先备份 `napcat.mjs`，再把插件 ID 插入白名单。升级 NapCat 后会覆盖修改，需要重新执行。

## 部署脚本（deploy/）

| 文件 | 说明 |
| --- | --- |
| `napcat.service` | systemd 单元，开机自启 + 崩溃自动重启，`-q YOUR_QQ_ID` 换成机器人 QQ 号即可实现快速登录 |
| `start_napcat.sh` | screen 方式启动（不装 systemd 时使用） |
| `stop_napcat.sh` | 停止 NapCat |
| `patch_allowlist.py` | 把插件 ID 加入官方白名单 |

systemd 部署示例：

```bash
sudo cp deploy/napcat.service /etc/systemd/system/napcat.service
sudo systemctl daemon-reload
sudo systemctl enable --now napcat
```

## 开发说明

插件导出 NapCat 的 `PluginModule` 生命周期函数：

- `plugin_init` 读取配置并启动定时检查
- `plugin_get_config` / `plugin_set_config` 读写配置
- `plugin_on_config_change` 在界面单字段变更时同步内存状态
- `plugin_cleanup` 清理定时器

发送消息通过 `ctx.actions.call('send_msg', params, ctx.adapterName, ctx.pluginManager.config)` 调用 OneBot 11 接口。

## 免责声明

本插件依赖非官方协议客户端实现，存在账号被风控的风险；请自行评估，并遵守目标群群规与所在地法律法规，不要用于骚扰、刷屏或任何违规用途。

## License

MIT
