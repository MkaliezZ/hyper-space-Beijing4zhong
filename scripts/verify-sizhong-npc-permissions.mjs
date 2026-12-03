import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

const manage = '/api/npcs/manage';
const claim = '/api/npcs/claim';
const school = '/m1/schools/sizhong';
const members = school + '/members';
const admin = '/admin.html?school=sizhong';
const npcDenied = 'school_npc_admin_required';
const ownerDenied = 'school_owner_required';
const codeHeader = grant => ({ Authorization: 'Bearer ' + grant.code });
const withdraw = npc => manage + '/' + npc.id + '/withdraw';
const revoke = grant => manage + '/codes/' + grant.id + '/revoke';
const issue = () => ({ requestId: randomUUID() });

async function expect(send, method, path, status, { data, headers, code } = {}) {
  const reply = await send(path, { method, data, headers });
  const actualCode = reply.data?.error?.code ?? reply.data?.code;
  assert.equal(reply.status, status, `${method} ${path} returned ${reply.status} (${actualCode ?? 'no error code'})`);
  if (code) assert.equal(actualCode, code);
  return reply.data;
}

function profile(listing, kind) {
  const appearance = listing.appearances.find(value => value.id === 'sports');
  assert(appearance);
  assert(listing.places.length > 0);
  return {
    name: `权限验收-${kind}-${randomUUID().slice(0, 8)}`,
    role: '校园测试角色',
    placeId: listing.places[0].id,
    appearance: appearance.id,
  };
}

export async function verifyNpcManager(send, agent, { owner }) {
  const listing = await expect(send, 'GET', manage, 200);
  assert.equal(listing.schoolId, 'sizhong');
  assert.equal(listing.canPublish, true);
  assert.equal(listing.canIssueCodes, true);
  assert.equal(listing.canManageSchool, owner);

  const grants = new Set();
  const npcs = new Set();
  try {
    const direct = profile(listing, '直接发布');
    const posted = (await expect(send, 'POST', manage, 201, { data: { ...issue(), npc: direct } })).npc;
    npcs.add(posted);
    assert.equal(posted.appearance, direct.appearance);

    const grant = await expect(send, 'POST', manage + '/codes', 201, { data: issue() });
    grants.add(grant);
    const delegated = profile(listing, '授权发布');
    const published = (await expect(agent, 'POST', claim, 201, { data: delegated, headers: codeHeader(grant) })).npc;
    grants.delete(grant);
    npcs.add(published);
    assert.equal(published.appearance, delegated.appearance);
    const active = await expect(send, 'GET', manage, 200);
    assert(active.npcs.some(npc => npc.id === published.id && npc.appearance === delegated.appearance && !npc.withdrawnAt));

    const unused = await expect(send, 'POST', manage + '/codes', 201, { data: issue() });
    grants.add(unused);
    await expect(send, 'POST', revoke(unused), 200, { data: {} });
    grants.delete(unused);
    await expect(agent, 'POST', claim, 410, { data: delegated, headers: codeHeader(unused), code: 'npc_code_unavailable' });

    for (const npc of npcs) await expect(send, 'POST', withdraw(npc), 200, { data: {} });
    const final = await expect(send, 'GET', manage, 200);
    for (const npc of npcs) assert(final.npcs.some(row => row.id === npc.id && row.withdrawnAt));
    npcs.clear();
  } finally {
    for (const npc of npcs) await send(withdraw(npc), { method: 'POST', data: {} });
    for (const grant of grants) await send(revoke(grant), { method: 'POST', data: {} });
  }
  return { list: 200, publish: 201, issue: 201, claimWithAppearance: 201, revoke: 200, revokedClaim: 410, withdraw: 200 };
}

async function sendHttp(origin, path, { method, data, headers }) {
  const response = await fetch(origin + path, {
    method,
    headers: { ...(data === undefined ? {} : { 'Content-Type': 'application/json' }), ...headers },
    ...(data === undefined ? {} : { body: JSON.stringify(data) }),
    signal: AbortSignal.timeout(15000),
  });
  const type = response.headers.get('content-type');
  return { status: response.status, data: type?.includes('application/json') ? await response.json() : await response.text() };
}

async function signIn(config, fixture) {
  const issuerOrigin = new URL(config.issuer).origin;
  const cookies = new Map();
  const request = async (url, options = {}) => {
    assert([config.origin, issuerOrigin].includes(new URL(url).origin), 'Unexpected fixture sign-in origin');
    const response = await fetch(url, {
      ...options,
      headers: { Cookie: [...cookies.values()].join('; '), ...options.headers },
      redirect: 'manual',
      signal: AbortSignal.timeout(15000),
    });
    for (const value of response.headers.getSetCookie()) {
      const pair = value.split(';')[0];
      cookies.set(pair.split('=')[0], pair);
    }
    return response;
  };
  const next = response => {
    assert([302, 303].includes(response.status), `Fixture sign-in redirect returned ${response.status}`);
    return new URL(response.headers.get('location'), response.url);
  };
  const start = await request(config.origin + '/auth/login');
  const screen = await request(next(start));
  assert.equal(screen.status, 200);
  const action = (await screen.text()).match(/<form[^>]+action="([^"]+)"/)?.[1];
  assert(action, 'Fixture sign-in form is missing');
  const url = new URL(action.replaceAll('&amp;', '&'), screen.url);
  assert.equal(url.origin, issuerOrigin);
  const submitted = await request(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ username: fixture.username, password: fixture.credentials[0].value, credentialId: '' }),
  });
  const callback = await request(next(submitted));
  assert.equal(next(callback).pathname, '/m1.html');
  assert(cookies.has('hd_m1'), 'Fixture browser session was not established');
  return (path, options) => sendHttp(config.origin, path, {
    ...options,
    headers: { Cookie: cookies.get('hd_m1'), ...options.headers },
  });
}

async function verifyFixture(studentName) {
  assert(['alice', 'bob'].includes(studentName), 'Use a dedicated student fixture');
  const stamp = JSON.parse(await readFile('/runtime/initialized.json', 'utf8'));
  const config = JSON.parse(await readFile(process.env.HD_M0_CONFIG, 'utf8'));
  assert(stamp.fixtureOnly && stamp.schoolDefinitionsHash && !config.managedAccounts &&
    config.schools.length === 1 && config.schools[0].schoolId === 'sizhong', 'Isolated Beijing Sizhong fixture required');
  const fixtures = JSON.parse(await readFile(config.configRoot + '/test-users.json', 'utf8'));
  const fixture = name => fixtures.find(entry => entry.username === name);
  const getSession = name => signIn(config, fixture(name));
  const agent = (path, options) => sendHttp(config.origin, path, options);
  const [owner, moderator, student] = await Promise.all(['moda', 'modb', studentName].map(getSession));
  const roster = async () => (await expect(owner, 'GET', members, 200)).members;

  async function assign(session, name, role) {
    const account = await expect(session, 'GET', '/m0/me', 200);
    const existing = (await roster()).find(row => row.user_id === account.userId);
    if (!existing) {
      const invitation = await expect(owner, 'POST', school + '/invitations', 200, {
        data: { ...issue(), email: fixture(name).email, role },
      });
      await expect(session, 'POST', '/m1/invitations/accept', 200, { data: { token: invitation.token } });
    } else {
      assert(existing.active && existing.role === role, `Unexpected fixture role for ${name}`);
    }
    return (await roster()).find(row => row.user_id === account.userId);
  }

  const moderatorRow = await assign(moderator, 'modb', 'moderator');
  const studentRow = await assign(student, studentName, 'student');
  const ownerRow = (await roster()).find(row => row.active && row.role === 'owner');
  const posting = await expect(student, 'GET', '/m0/schools/sizhong/forum/posting-state', 200);
  assert(Number.isFinite(posting.retryAfterMs) && posting.retryAfterMs >= 0);
  const canPostAt = Date.now() + posting.retryAfterMs;
  const roleUpdate = (row, role) => ({ ...issue(), userId: row.user_id, expectedRevision: row.revision, active: true, role });
  const report = {};
  report.moderator = await verifyNpcManager(moderator, agent, { owner: false });
  report.owner = await verifyNpcManager(owner, agent, { owner: true });

  const listing = await expect(moderator, 'GET', manage, 200);
  const input = profile(listing, '学生权限');
  await expect(student, 'GET', manage, 403, { code: npcDenied });
  await expect(student, 'POST', manage, 403, { data: { ...issue(), npc: input }, code: npcDenied });
  await expect(student, 'POST', manage + '/codes', 403, { data: issue(), code: npcDenied });
  await expect(student, 'POST', claim, 403, { data: input, code: npcDenied });
  const grant = await expect(moderator, 'POST', manage + '/codes', 201, { data: issue() });
  await expect(student, 'POST', claim, 403, { data: input, headers: codeHeader(grant), code: npcDenied });
  await expect(student, 'POST', revoke(grant), 403, { data: {}, code: npcDenied });
  const { npc } = await expect(agent, 'POST', claim, 201, { data: input, headers: codeHeader(grant) });
  await expect(student, 'POST', withdraw(npc), 403, { data: {}, code: npcDenied });
  await expect(moderator, 'POST', withdraw(npc), 200, { data: {} });
  report.student = { list: 403, publish: 403, issue: 403, claim: 403, claimWithCodeAndStudentSession: 403, revoke: 403, withdraw: 403 };

  const page = await expect(owner, 'GET', admin, 200);
  assert.match(page, /<html/i);
  for (const nonOwner of [moderator, student]) await expect(nonOwner, 'GET', admin, 403, { code: ownerDenied });
  await expect(moderator, 'GET', members, 403, { code: ownerDenied });
  await expect(moderator, 'POST', members, 403, { data: roleUpdate(studentRow, 'moderator'), code: ownerDenied });
  await expect(owner, 'POST', members, 409, { data: roleUpdate(studentRow, 'owner'), code: 'school_owner_already_exists' });
  await expect(owner, 'POST', members, 409, { data: roleUpdate(ownerRow, 'moderator'), code: 'last_owner_required' });
  report.school = { ownerAdmin: 200, moderatorAdmin: 403, studentAdmin: 403, ownerMembers: 200,
    moderatorMembers: 403, moderatorRoleChange: 403, secondOwner: 409, removeLastOwner: 409 };

  const stale = await expect(moderator, 'POST', manage + '/codes', 201, { data: issue() });
  const demoted = await expect(owner, 'POST', members, 200, { data: roleUpdate(moderatorRow, 'student') });
  try {
    await expect(agent, 'POST', claim, 403, { data: input, headers: codeHeader(stale), code: npcDenied });
  } finally {
    await expect(owner, 'POST', members, 200, { data: roleUpdate({ ...moderatorRow, revision: demoted.revision }, 'moderator') });
    await expect(owner, 'POST', revoke(stale), 200, { data: {} });
  }
  report.claimAfterIssuerDemotion = 403;

  const forum = school + '/forum';
  if (canPostAt > Date.now()) await delay(canPostAt - Date.now() + 100);
  const post = await expect(student, 'POST', forum, 200, { data: {
    action: 'submit', ...issue(), title: 'NPC 权限回归 ' + randomUUID().slice(0, 8), content: '独立测试校园的论坛审核回归。',
  } });
  assert(post.id, 'Forum submission returned no post ID');
  await expect(student, 'POST', forum, 403, { data: { action: 'approve', id: post.id }, code: 'moderation_denied' });
  const approved = await expect(moderator, 'POST', forum, 200, { data: { action: 'approve', id: post.id } });
  assert.equal(approved.status, 'published');
  await expect(owner, 'POST', forum, 200, { data: { action: 'withdraw', id: post.id } });
  report.forum = { studentSubmit: 200, studentApprove: 403, moderatorApprove: 200, ownerWithdraw: 200 };
  console.log(JSON.stringify(report));
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await verifyFixture(process.argv[2] ?? 'alice');
}
