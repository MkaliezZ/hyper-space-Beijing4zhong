# 北京四中版完整本机服务

## 启动和登录

Windows 双击 `START-SIZHONG-FULL.cmd`。首次启动完成后自动打开 [北京四中校园](http://127.0.0.1:6294/)。启动窗口显示校园日志。后续启动沿用同一份账号、角色、留言、聊天和数据库。

在项目目录的 Windows 终端运行以下命令，可在本机窗口查看本实例随机生成的演示管理员账号。打开校园的“登录”入口，或访问 [校园登录](http://127.0.0.1:6294/auth/login)，输入窗口中的账号和密码。

```cmd
START-SIZHONG-FULL.cmd account
```

| 操作 | Windows 终端命令 |
| --- | --- |
| 启动并返回终端 | `START-SIZHONG-FULL.cmd start` |
| 查看容器与健康状态 | `START-SIZHONG-FULL.cmd status` |
| 查看校园日志 | `START-SIZHONG-FULL.cmd logs` |
| 停止服务，保留全部数据 | `START-SIZHONG-FULL.cmd stop` |

WSL 入口为 `sudo bash scripts/run-sizhong-local.sh start`，接受相同的操作名。Windows 入口使用 Ubuntu-22.04 的独立 Docker Engine。关闭电脑后，下次运行启动器即可继续。

## 本地地址和存储

| 组件 | 用途 | 本机端口 |
| --- | --- | --- |
| Hyper Dimension | 校园、服务目录与接待 | 6294 |
| Keycloak | 统一登录 | 9284 |
| NodeBB | 校园论坛 | 5674 |
| Nakama | 联系人与社交服务 | 9454 |
| PostgreSQL / pgvector | 账号、校园状态与语义检索 | 55554 |

Compose 项目为 `hyper-sizhong-local`，数据库命名空间为 `sizhonglocal`。部署密钥和配置保存在 WSL 的 `/var/lib/hyper-dimension/sizhong-local`。长期数据位于 `hyper-sizhong-local_runtime`、`hyper-sizhong-local_postgres` 和 `hyper-sizhong-local_backups` 三个 Docker 命名卷中。迁移时应同时备份这些卷与上述配置目录。

启动器先构建四中应用镜像并等待五个服务健康，再初始化虚构账号和校园资料索引。启动中断后重新执行相同命令。已有资料版本和校园负责人会被保留。

## 运行依赖

本机复用含 Node、Keycloak、NodeBB、Nakama 和本地中文向量模型的 `hyper-campus:uw-local-native` 依赖层，每次启动从本项目源码构建 `hyper-campus:sizhong-local`，应用容器运行构建好的四中代码。本地资料接待无需模型密钥。

换机时需安装 x86-64 Linux、Docker Engine、Compose v2 或更新版、Python 3 和 `flock`。启动器优先寻找已有兼容依赖镜像；找不到时会恢复仓库指定的公共版本和校验值并构建依赖镜像。也可显式设置 `SIZHONG_BASE_IMAGE` 指向已有的完整基础镜像。PostgreSQL 使用 Compose 锁定的 pgvector 镜像摘要。

## 发布校园 NPC

使用学校负责人或管理员账号登录，从「NPC 索引 → 管理 NPC」进入 `/npc-management.html`。可以填写名称、角色、校园地点和像素形象后直接发布，也可以生成授权码，将页面提供的请求说明交给自己的 Agent。

Agent 向 `POST /api/npcs/claim` 提交角色资料，使用 `Authorization: Bearer <授权码>` 请求头。授权在 30 分钟内有效，允许发布一个 NPC。兑现时校验签发人和请求携带的校园身份的实时权限。重复提交同一份资料返回同一角色。学校负责人和管理员可以撤销待使用的授权码，或从校园地图和 NPC 索引下架已发布的自定义角色。

[NPC 权限验收与回滚](NPC-MODERATOR-PERMISSION.md) 记录角色边界和部署操作。

## 启用 NPC 对话

在 WSL 的 `/var/lib/hyper-dimension/sizhong-local/npc-model-key` 保存单行 DeepSeek 密钥，设置所有者为 UID/GID `10001:10001`、权限为 `0400`，然后运行 `START-SIZHONG-FULL.cmd start`。启动器加载 `deploy/compose.npc.yaml`，NPC 对话使用 `deepseek-flash`。

其他完整校园实例可以在原有 Compose 文件后追加 `-f deploy/compose.npc.yaml`，并通过 `SIZHONG_NPC_KEY_PATH` 指定主机上的私有密钥文件。

## 启用生成式接待

默认实例使用本地校园资料接待与 NPC 日程。生成式接待通过 Hermes 调用 DeepSeek，需要独立的 DeepSeek API 密钥、外网和带 Hermes 的基础镜像。

1. 在 WSL 项目目录准备固定版本的 Hermes 依赖，然后构建运行镜像。这里的核心基础镜像为本机已验证的 `hyper-campus:uw-local-native`。

   ```sh
   python3 scripts/restore-source-artifacts.py --fetch
   sudo docker build --build-arg HD_CORE_IMAGE=hyper-campus:uw-local-native -f base/deploy/Dockerfile.hermes -t hyper-dimension-base:hermes base
   ```

2. 将单行密钥文件存放在 WSL 的 `/var/lib/hyper-dimension/sizhong-local/reception-model-key`，所有者设为 UID/GID `10001:10001`，权限设为 `0400`。该目录由 root 管理，位于 Git 工程外。
3. 使用 `sudoedit /var/lib/hyper-dimension/sizhong-local/compose.env` 设置下面两个字段，然后再次运行启动器。

   ```dotenv
   HD_SIZHONG_HERMES_ENABLED=1
   HD_RECEPTION_MODEL_KEY_FILE=/var/lib/hyper-dimension/sizhong-local/reception-model-key
   ```

4. 启动器选择 `hyper-dimension-base:hermes` 并加载 `deploy/compose.hermes.yaml`，仅将密钥文件挂载到校园应用容器。设置 `HD_SIZHONG_HERMES_ENABLED=0` 后再启动，即可恢复本地资料模式。
