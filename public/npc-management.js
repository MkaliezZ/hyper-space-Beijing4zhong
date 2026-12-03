const api = '/api/npcs/manage';
const byId = id => document.getElementById(id);
const workspace = byId('management-workspace');
const form = byId('publish-form');
const status = byId('status');
const instructions = byId('agent-instructions');
const date = new Intl.DateTimeFormat('zh-CN', { dateStyle: 'short', timeStyle: 'short', hour12: false });
let ready = false;
let currentListing;
let displayedCodeId;
let publicationRequest;
let activeRequest = false;

function requestId() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), value =>
    value.toString(16).padStart(2, '0')).join('');
}

async function request(path = '', data) {
  const response = await fetch(api + path, data === undefined ? {} : {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  const result = await response.json();
  if (response.ok) return result;
  const message = {
    401: '请登录校园管理员账号。',
    403: '只有学校负责人和管理员可以管理 NPC。',
    404: '当前校园尚未启用 NPC 管理。',
  }[response.status] ?? result.error?.message;
  throw Object.assign(new Error(message || '请求未完成，请重试。'), { status: response.status });
}

function clearInstructions() {
  displayedCodeId = undefined;
  instructions.value = '';
  byId('agent-handoff').hidden = true;
}

function item(label, detail, buttonText, action) {
  const li = document.createElement('li');
  const copy = document.createElement('div');
  const name = document.createElement('strong');
  const subtitle = document.createElement('small');
  const button = document.createElement('button');
  name.textContent = label;
  subtitle.textContent = detail;
  button.type = 'button';
  button.textContent = buttonText;
  button.setAttribute('aria-label', buttonText + ' ' + label);
  button.addEventListener('click', () => perform(button, action));
  copy.append(name, subtitle);
  li.append(copy, button);
  return li;
}

function showList(list, items, empty) {
  if (items.length) {
    list.replaceChildren(...items);
    return;
  }
  const row = document.createElement('li');
  row.textContent = empty;
  list.replaceChildren(row);
}

async function refresh() {
  const data = await request();
  const { placeId, appearance } = form.elements;
  if (!ready) {
    placeId.replaceChildren(...data.places.map(place => new Option(place.name, place.id)));
    appearance.replaceChildren(...data.appearances.map(preset => new Option(preset.name, preset.id)));
    byId('code-minutes').textContent = data.codeLifetimeMinutes;
    ready = true;
  }
  currentListing = data;
  render(data);
  byId('school-admin').hidden = !data.canManageSchool;
  workspace.hidden = false;
  byId('login').hidden = true;
  return data;
}

function render(data) {
  const places = new Map(data.places.map(place => [place.id, place.name]));
  const pending = data.codes.filter(code => code.status === 'ready');
  showList(byId('pending-codes'), pending.map(code =>
    item('授权 ' + code.id.slice(0, 8), date.format(code.expiresAt) + ' 到期', '撤销', async () => {
      await request('/codes/' + code.id + '/revoke', {});
      if (displayedCodeId === code.id) clearInstructions();
      await refresh();
      status.textContent = '授权码已撤销。';
    })), '暂无待使用的授权码。');
  if (displayedCodeId && !pending.some(code => code.id === displayedCodeId)) clearInstructions();

  const published = data.npcs.filter(npc => !npc.withdrawnAt);
  showList(byId('published-npcs'), published.map(npc =>
    item(npc.name, [npc.role, places.get(npc.placeId) || npc.placeId].join(' · '), '下架', async () => {
      await request('/' + npc.id + '/withdraw', {});
      await refresh();
      status.textContent = npc.name + ' 已下架。';
    })), '暂无自定义 NPC。');
}

function showError(error) {
  status.textContent = error.message;
  if (error.status === 401 || error.status === 403) {
    clearInstructions();
    workspace.hidden = true;
    byId('login').hidden = error.status !== 401;
  }
}

async function perform(control, task) {
  if (activeRequest) return;
  activeRequest = true;
  control.disabled = true;
  try {
    await task();
  } catch (error) {
    showError(error);
  } finally {
    control.disabled = false;
    activeRequest = false;
  }
}

form.addEventListener('submit', event => {
  event.preventDefault();
  const values = new FormData(form);
  const npc = {
    name: values.get('name').trim(),
    role: values.get('role').trim() || '校园伙伴',
    placeId: values.get('placeId'),
    appearance: values.get('appearance'),
    description: values.get('description').trim(),
  };
  const fingerprint = JSON.stringify(npc);
  if (publicationRequest?.fingerprint !== fingerprint) publicationRequest = { fingerprint, id: requestId() };
  void perform(byId('publish-fields'), async () => {
    const result = await request('', { requestId: publicationRequest.id, npc });
    form.reset();
    publicationRequest = undefined;
    await refresh();
    status.textContent = result.npc.name + ' 已发布，可在校园的 NPC 索引中查看。';
  });
});

byId('issue-code').addEventListener('click', event => {
  void perform(event.currentTarget, async () => {
    const issued = await request('/codes', { requestId: requestId() });
    const data = currentListing;
    const example = {
      name: '填写 NPC 名称',
      role: '校园伙伴',
      placeId: form.elements.placeId.value,
      appearance: form.elements.appearance.value,
      description: '填写公开简介',
    };

    displayedCodeId = issued.id;
    instructions.value = [
      '请用 HTTP 工具发送以下请求，发布一位校园 NPC。按需要修改 JSON 中的角色资料。',
      'POST ' + new URL(data.claimPath, location.origin).href,
      'Authorization: Bearer ' + issued.code,
      'Content-Type: application/json',
      '',
      JSON.stringify(example, null, 2),
      '',
      '可选地点 ID：' + data.places.map(place => place.id + '（' + place.name + '）').join('、'),
      '可选形象：' + data.appearances.map(preset => preset.id).join('、'),
      'HTTP 201 表示发布成功。网络失败时可以重发相同正文，HTTP 200 返回同一角色的记录。',
    ].join('\n');
    byId('code-expiration').textContent = date.format(issued.expiresAt) + ' 到期';
    byId('agent-handoff').hidden = false;
    status.textContent = '授权码已生成，可以复制给你的 Agent。';
    await refresh();
  });
});

byId('copy-instructions').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(instructions.value);
    status.textContent = '已复制授权码和接入说明。';
  } catch {
    instructions.focus();
    instructions.select();
    status.textContent = '已选中接入说明，请按 Ctrl+C 复制。';
  }
});

byId('refresh-list').addEventListener('click', event => {
  void perform(event.currentTarget, async () => {
    await refresh();
    status.textContent = '已刷新。';
  });
});

try {
  await refresh();
  status.textContent = '';
} catch (error) {
  showError(error);
}
