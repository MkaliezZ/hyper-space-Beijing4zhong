# 北京四中 NPC 管理权限

`manage-npc` 单独控制 NPC 列表、发布、发码、兑现、撤销和下架。论坛审核继续使用 `moderate`，以后调整论坛审核职责时，NPC 权限由独立规则决定。`manage` 控制全校管理页面、成员和角色。学校最多保留一位有效负责人，成员更新与 NPC 写入沿用同一把学校权限事务锁。

| 学校角色 | NPC 管理 | `/admin.html` 和成员管理 |
| --- | --- | --- |
| `owner` 负责人 | 允许 | 允许 |
| `moderator` 管理员 | 允许 | 403 `school_owner_required` |
| `student` 学生、`partner` 合作方、`affiliate` 关联成员 | 403 `school_npc_admin_required` | 403 |

一次性授权码用于 Agent 发布。若请求同时携带校园登录会话，兑现时也校验该会话的角色。签发人的权限被撤回后，尚未使用的授权码失效。

## 构建与验收

部署包使用 `deploy/Dockerfile` 构建在完整基础镜像 `hyper-campus:uw-local-native` 之上。保留原 Compose 配置、数据卷和私有密钥挂载。

```sh
docker build --pull=false --build-arg UW_BASE_IMAGE=hyper-campus:uw-local-native \
  -f deploy/Dockerfile -t hyper-campus:sizhong-npc-permission .
docker run --rm --network none --entrypoint sha256sum hyper-campus:sizhong-npc-permission \
  /uw/src/npc-management.mjs /app/src/platform/permissions.mjs
```

在独立测试栈初始化虚构账号并运行 `seed-uw-fixtures` 后，执行 `docker exec <测试容器> node /uw/scripts/verify-sizhong-npc-permissions.mjs alice`。用同一个 Compose 项目和镜像执行 `up -d --force-recreate --no-deps --no-build --wait base`，换用 `bob` 重跑，以便两次论坛审核分别使用独立的虚构投稿人。

## 回滚

回滚只重建 `base`，沿用原数据库、账号和 NPC 数据。使用目标环境保存的上一版应用镜像和相应 Compose 配置。重建后检查该环境的 `/health`。

本机在 WSL 中从当前项目目录执行。

```sh
root=/var/lib/hyper-dimension/sizhong-local
export HD_STACK_IMAGE='previous-app-image:tag'
export SIZHONG_NPC_KEY_PATH="$root/npc-model-key"
docker compose --project-name hyper-sizhong-local --env-file "$root/compose.env" \
  -f deploy/compose.yaml -f deploy/compose.npc.yaml \
  up -d --no-deps --no-build --pull never --force-recreate --wait base
```
