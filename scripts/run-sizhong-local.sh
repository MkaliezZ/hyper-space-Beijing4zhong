#!/usr/bin/env bash
set -euo pipefail

action=${1:-start}
case "$action" in start|status|stop|logs|account) ;; *) echo "用法：$0 [start|status|stop|logs|account]" >&2; exit 2;; esac
project=hyper-sizhong-local
namespace=sizhonglocal
state=/var/lib/hyper-dimension
config="$state/sizhong-local"
export HD_STACK_IMAGE=hyper-campus:sizhong-local
if ((EUID != 0)); then exec sudo -- bash "$0" "$action"; fi
cd "$(dirname "$0")/.."
if ! docker info >/dev/null 2>&1; then
  [[ "$action" == start ]] || { echo 'Docker 当前未运行。'; exit 1; }
  service docker start
fi
docker compose version >/dev/null
umask 077
mkdir -p "$state"
exec 9>"$state/sizhong-start.lock"
flock 9

if [[ ! -e "$config" ]]; then
  [[ "$action" == start ]] || { echo '四中实例还未初始化。'; exit 1; }
  if [[ -n "$(docker volume ls -q --filter "label=com.docker.compose.project=$project")" ]]; then
    echo "已找到四中数据卷。请先恢复对应的 $config，再启动。" >&2; exit 1
  fi
  pending=$(mktemp -d "$state/.sizhong-config.XXXXXX")
  python3 base/deploy/configure.py --out "$pending/settings" --project "$project" --namespace "$namespace" --fixtures \
    --base-port 6294 --idp-port 9284 --forum-port 5674 --nakama-port 9454 --pg-port 55554 >/dev/null
  # configure.py puts absolute secret paths in the env file. Publish the finished directory atomically.
  python3 - "$pending/settings" "$config" <<'PY'
import json, os, pathlib, sys
draft, final = map(pathlib.Path,sys.argv[1:])
env = draft / 'compose.env'
rows = env.read_text().splitlines()
rows = [('HD_POSTGRES_PASSWORD_FILE='+json.dumps(str(final/'postgres-password'))) if line.startswith('HD_POSTGRES_PASSWORD_FILE=') else line for line in rows]
env.write_text('\n'.join(rows)+'\n')
os.rename(draft,final)
PY
  rmdir "$pending"
fi
python3 - "$config" "$project" "$namespace" <<'PY'
import json,pathlib,sys
root=pathlib.Path(sys.argv[1])
deployment=json.loads((root/'deployment.json').read_text())
if (deployment.get('project'),deployment.get('namespace'),deployment.get('fixtureOnly'))!=(sys.argv[2],sys.argv[3],True):
    raise SystemExit('配置不属于本地四中实例，请检查 '+str(root))
PY
compose=(docker compose --project-name "$project" --env-file "$config/compose.env" -f deploy/compose.yaml)
hermes=$(python3 - "$config/compose.env" <<'PY'
import pathlib,sys
values={}
for line in pathlib.Path(sys.argv[1]).read_text().splitlines():
    if not line.lstrip().startswith('#') and '=' in line:
        k,v=line.split('=',1)
        values[k]=v.strip().strip('"').strip("'")
print('yes' if values.get('HD_SIZHONG_HERMES_ENABLED')=='1' else 'no')
PY
)
if [[ "$hermes" == yes ]]; then compose+=(-f deploy/compose.hermes.yaml); fi
if [[ -f "$config/npc-model-key" ]]; then
  export SIZHONG_NPC_KEY_PATH="$config/npc-model-key"
  compose+=(-f deploy/compose.npc.yaml)
fi

case "$action" in
  status) "${compose[@]}" ps -a; exit;;
  stop) "${compose[@]}" stop; exit;;
  logs) flock -u 9; exec "${compose[@]}" logs -f --tail=20 base;;
  account)
    "${compose[@]}" exec -T base node --input-type=module - <<'NODE'
import {readFile} from 'node:fs/promises';
const config=JSON.parse(await readFile(process.env.HD_M0_CONFIG,'utf8'));
const stamp=JSON.parse(await readFile('/runtime/initialized.json','utf8'));
if (!stamp.fixtureOnly || config.schools[0].schoolId!=='sizhong') throw Error('需要本地四中演示实例');
const accounts=JSON.parse(await readFile(config.configRoot+'/test-users.json','utf8'));
const user=accounts.find(a=>a.username==='moda');
console.log('本机演示账号：'+user.username+'\n本机演示密码：'+user.credentials[0].value);
NODE
    exit;;
esac

base_image=${SIZHONG_BASE_IMAGE:-}
if [[ -z "$base_image" ]]; then
  candidates=(hyper-campus:uw-local-native hyper-dimension-base:integrations)
  if [[ "$hermes" == yes ]]; then candidates=(hyper-dimension-base:hermes); fi
  for candidate in "${candidates[@]}"; do
    if docker image inspect "$candidate" >/dev/null 2>&1; then base_image="$candidate"; break; fi
  done
fi
if [[ -z "$base_image" ]]; then
  if [[ "$hermes" == yes ]]; then
    echo '请用 SIZHONG_BASE_IMAGE 指定含 Hermes 的基础镜像，然后重启。' >&2
    exit 1
  fi
  base_image=hyper-dimension-base:integrations
  python3 scripts/restore-source-artifacts.py --fetch
  docker build -f base/deploy/Dockerfile -t "$base_image" base
fi
if [[ -z "$("${compose[@]}" ps -aq)" ]]; then
  python3 - <<'PY'
import socket
for port in (6294,9284,9285,5674,9452,9453,9454,9455,55554):
    with socket.socket() as sock:
        try: sock.bind(('127.0.0.1',port))
        except OSError: raise SystemExit(f'首次初始化需要空闲的本机端口 {port}，请释放端口后重试。')
PY
fi
if [[ "$hermes" == yes ]]; then
  docker run --rm --network none --entrypoint /usr/bin/test "$base_image" -x /opt/hermes/.venv/bin/python
fi
# The four application services and local Chinese embedding index share this dependency layer.
docker run --rm --network none --entrypoint /bin/sh "$base_image" -ec '
  for file in /opt/hd-services/node/bin/node /opt/hd-services/keycloak/bin/kc.sh /opt/hd-services/nodebb/app.js \
    /opt/hd-services/nakama/nakama /opt/embedding/bin/python /app/public/admin/app.js /app/deploy/reception-env.mjs; do
    test -s "$file" || { echo "基础镜像缺少 $file" >&2; exit 1; }
  done
  echo "15b717c382bcb518ba457b93ea6850ede7f4f1cd8937454aa06972366cd19bcc  /app/models/bge-small-zh-v1.5/model_quantized.onnx" | sha256sum -c - >/dev/null'
docker build --provenance=false --pull=false --build-arg UW_BASE_IMAGE="$base_image" -f deploy/Dockerfile -t "$HD_STACK_IMAGE" .
if ! "${compose[@]}" up -d --no-build --wait --wait-timeout 300; then
  "${compose[@]}" ps -a
  echo '请检查未就绪服务的日志，修复后重新执行 start。' >&2
  exit 1
fi
if ! "${compose[@]}" exec -T base test -f /runtime/sizhong-local-seeded; then
  "${compose[@]}" run --rm --no-deps -e HD_M1_TEST_FIXTURE=1 utility seed-uw-fixtures
  "${compose[@]}" exec -T -e HD_M1_TEST_FIXTURE=1 base node /uw/scripts/seed-sizhong-public-info.mjs
  "${compose[@]}" exec -T base touch /runtime/sizhong-local-seeded
fi
echo '四中校园已启动：http://127.0.0.1:6294/'
