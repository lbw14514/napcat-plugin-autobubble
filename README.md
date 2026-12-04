# napcat-plugin-autobubble

定时在指定 QQ 群发送语句池里的随机消息 账号登录后给自己发一条启动通知 这是 NapCat 插件 所有配置都在 NapCat WebUI 的插件面板里图形化修改 保存即生效

> **警告 不要用 它会招致账号封禁**
>
> 本插件依赖非官方协议客户端实现 存在账号被风控的风险 请自行评估 并遵守目标群群规与所在地法律法规 不要用于骚扰 刷屏或任何违规用途

## 功能

- 每天固定时间点在指定群自动发言 支持多个群 多个时间点
- 语句池按行拆分 每次随机抽取一条
- 可以设随机延迟 避免多个群整点同时发送
- 账号登录后自动向自己发送私聊通知 默认内容「服务已启动」
- 配置界面由 NapCat WebUI 自动生成 无需手动改文件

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

配置文件保存在 NapCat 的插件配置路径 `ctx.configPath` WebUI 中修改后会自动写回

时间点只认 `HH:MM` 小时超过 23 或分钟超过 59 的值会被忽略 保存配置时插件日志里会给出一次告警

## 时区

本插件所有时间判断都按**服务器本地时区** 服务器跑在 UTC 上时 填 `09:00` 实际会在北京时间 17:00 才发

想固定时区就给 NapCat 进程设 `TZ` 环境变量 比如 `TZ=Asia/Shanghai` systemd 部署时把 `Environment=TZ=Asia/Shanghai` 写进单元文件

## 安装

1. 把本仓库内容放到 NapCat 插件目录

   ```
   <QQ安装目录>/resources/app/app_launcher/napcat/plugins/napcat-plugin-autobubble/
   ```

   目录内至少需要 `index.mjs` `lib.mjs` `package.json`

2. 在 NapCat 的 `config/plugins.json` 中启用插件 否则扫描到也不会加载

   ```json
   {
     "napcat-plugin-autobubble": true
   }
   ```

3. 重启 NapCat

4. 打开 NapCat WebUI 进入「插件管理」在「自动冒泡」的配置面板里填写群号 时间点 语句池

## 部署与开发

systemd 单元 白名单 patch 生命周期说明 测试方法都在 [DEVELOPER.md](DEVELOPER.md)

## License

MIT
