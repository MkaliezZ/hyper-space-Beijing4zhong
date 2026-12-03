import { randomBytes, randomUUID } from 'node:crypto';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { baseRoot, protocol } from './base.mjs';
import { visitorCatalog } from './visitor-avatar.mjs';

const managementPath = '/api/npcs/manage';
const claimPath = '/api/npcs/claim';
const codeLifetimeMs = 30 * 60 * 1000;
const claimHeader = /^Bearer (hd_npc_[A-Za-z0-9_-]{43})$/;
const embeddedCode = /hd_npc_[A-Za-z0-9_-]{43}/;
const appearanceNames = { campus: '校园制服', library: '图书馆', sports: '运动装', creative: '社团活动' };
const appearances = visitorCatalog.presets.map(({id}) => ({ id, name: appearanceNames[id] ?? id }));
const { digest, fields, identifier, text, fail } = protocol;

function npcView({id, name, role, placeId, appearance, description, createdAt, withdrawnAt}) {
  return {id, name, role, placeId, appearance, description, createdAt, withdrawnAt};
}

function codeStatus(grant, time) {
  if (grant.revokedAt) return 'revoked';
  if (grant.npcId) return 'used';
  return grant.expiresAt <= time ? 'expired' : 'ready';
}

export async function createNpcManagement({ platform, store, schoolId, nav }) {
  const { db, identity } = platform;
  const { scope, audit } = await import(pathToFileURL(join(baseRoot, 'src/platform/permissions.mjs')));
  const placeOptions = nav.places.map(({id, name}) => ({id, name}));
  const placeIds = new Set(placeOptions.map(({id}) => id));
  const appearanceIds = new Set(appearances.map(({id}) => id));

  function registry(d) {
    const current = d.sizhongNpcManagement ?? { schema: 1, schoolId, npcs: {}, codes: {}, receipts: {} };
    if (current.schema !== 1 || current.schoolId !== schoolId)
      throw new Error('NPC registry belongs to a different school or version');
    return current;
  }

  function profile(input) {
    const { name, placeId, role = '校园伙伴', appearance = 'campus', description } =
      fields(input, ['name', 'placeId', 'role', 'appearance', 'description'], 'NPC');
    if (!placeIds.has(placeId)) fail('npc_place_invalid', '请选择有效的校园地点。');
    if (!appearanceIds.has(appearance)) fail('npc_appearance_invalid', '请选择可用的像素形象。');
    const npc = {
      name: text(name, 40),
      role: text(role, 40),
      placeId,
      appearance,
      description: description === undefined || description === '' ? '' : text(description, 240),
    };
    if ([npc.name, npc.role, npc.description].some(value => embeddedCode.test(value)))
      fail('npc_code_in_profile', '请从公开的 NPC 资料中移除授权码。');
    return npc;
  }

  async function lockPermissions(client) {
    await client.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))', [schoolId + ':permissions']);
  }

  function write(userId, operation) {
    return store.combined(async (state, client) => {
      await lockPermissions(client);
      await scope(db, schoolId, userId, null, 'manage-npc', client);
      const current = state.sizhongNpcManagement = registry(state);
      return operation(current, client);
    });
  }

  async function addNpc(current, client, userId, details, grant) {
    const id = 'custom-' + randomUUID();
    const npc = { id, ...details, createdAt: Date.now(), withdrawnAt: null };
    current.npcs[id] = npc;
    if (grant) {
      await audit(client, schoolId, null, 'npc.publish', id, {
        actorKind: 'system', source: 'delegated-agent', onBehalfOf: userId, grantId: grant.id,
      });
    } else {
      await audit(client, schoolId, userId, 'npc.publish', id, { source: 'school-admin' });
    }
    return npcView(npc);
  }

  async function claim(req, body) {
    const secret = req.headers.authorization?.match(claimHeader)?.[1];
    const actor = !secret && req.headers.authorization
      ? await identity.user(req)
      : await identity.browserUser(req);
    if (actor) await scope(db, schoolId, actor.user_id, null, 'manage-npc');
    if (!secret) fail('npc_code_required', '请在 Authorization 请求头中提供 NPC 授权码。', 401);
    const key = digest(secret);
    if (!registry(store.read()).codes[key])
      fail('npc_code_unavailable', '授权码无效、已撤销或已过期。', 410);

    const details = profile(await body(req));
    const fingerprint = digest(details);
    return store.combined(async (state, client) => {
      await lockPermissions(client);
      const current = registry(state);
      const grant = current.codes[key];
      if (!grant || grant.revokedAt)
        fail('npc_code_unavailable', '授权码无效、已撤销或已过期。', 410);
      await scope(db, schoolId, grant.userId, null, 'manage-npc', client);
      if (actor && actor.user_id !== grant.userId)
        await scope(db, schoolId, actor.user_id, null, 'manage-npc', client);
      if (grant.expiresAt <= Date.now())
        fail('npc_code_unavailable', '授权码无效、已撤销或已过期。', 410);
      if (grant.npcId) {
        if (grant.fingerprint !== fingerprint)
          fail('npc_code_used', '这段授权码已用于发布一个 NPC。', 409);
        return { npc: npcView(current.npcs[grant.npcId]), replayed: true };
      }

      const npc = await addNpc(current, client, grant.userId, details, grant);
      grant.npcId = npc.id;
      grant.fingerprint = fingerprint;
      return { npc };
    });
  }

  return {
    published(state = store.read()) {
      return Object.values(registry(state).npcs).filter(npc => !npc.withdrawnAt && placeIds.has(npc.placeId));
    },
    async handle(req, res, { url, json, body }) {
      const path = url.pathname;
      if (path === claimPath) {
        if (req.method !== 'POST') fail('method_denied', '请使用 POST。', 405);
        const result = await claim(req, body);
        json(res, result.replayed ? 200 : 201, result);
        return true;
      }
      if (path !== managementPath && !path.startsWith(managementPath + '/')) return false;
      const userId = (await identity.user(req)).user_id;
      const member = await scope(db, schoolId, userId, null, 'manage-npc');
      if (req.method === 'GET' && path === managementPath) {
        const current = registry(store.read());
        const now = Date.now();
        json(res, 200, {
          schoolId,
          canPublish: true,
          canIssueCodes: true,
          canManageSchool: member.role === 'owner',
          places: placeOptions,
          appearances,
          codeLifetimeMinutes: codeLifetimeMs / 60000,
          claimPath,
          npcs: Object.values(current.npcs).map(npcView).reverse(),
          codes: Object.values(current.codes).map(grant => ({
            id: grant.id, status: codeStatus(grant, now), expiresAt: grant.expiresAt, npcId: grant.npcId,
          })).reverse(),
        });
        return true;
      }

      if (req.method !== 'POST') fail('method_denied', '请使用 POST。', 405);
      if (path === managementPath) {
        const { requestId, npc: input } = fields(await body(req), ['requestId', 'npc'], 'NPC publication');
        const details = profile(input);
        const key = digest([userId, identifier(requestId)]);
        const fingerprint = digest(details);
        const result = await write(userId, async (current, client) => {
          const old = current.receipts[key];
          if (old) {
            if (old.fingerprint !== fingerprint)
              fail('request_conflict', '本次请求的内容已变更，请重新提交。', 409);
            return { npc: npcView(current.npcs[old.npcId]), replayed: true };
          }
          const npc = await addNpc(current, client, userId, details);
          current.receipts[key] = { npcId: npc.id, fingerprint };
          return { npc };
        });
        json(res, result.replayed ? 200 : 201, result);
        return true;
      }

      if (path === managementPath + '/codes') {
        const { requestId } = fields(await body(req), ['requestId'], 'NPC authorization');
        const id = digest([userId, identifier(requestId)]);
        const result = await write(userId, async (current, client) => {
          if (Object.values(current.codes).some(grant => grant.id === id))
            fail('npc_code_already_issued', '这次请求已经生成授权码，可撤销后另行生成。', 409);
          const code = 'hd_npc_' + randomBytes(32).toString('base64url');
          const expiresAt = Date.now() + codeLifetimeMs;
          current.codes[digest(code)] = { id, userId, expiresAt, revokedAt: null, npcId: null };
          await audit(client, schoolId, userId, 'npc.code.issue', id, { expiresAt });
          return { id, code, expiresAt };
        });
        json(res, 201, result);
        return true;
      }

      const revoke = path.match(/^\/api\/npcs\/manage\/codes\/([a-f0-9]{64})\/revoke$/);
      const withdraw = path.match(/^\/api\/npcs\/manage\/(custom-[a-f0-9-]{36})\/withdraw$/);
      if (!revoke && !withdraw) fail('npc_management_action_missing', '找不到此管理操作。', 404);

      await write(userId, async (current, client) => {
        if (revoke) {
          const id = revoke[1];
          const grant = Object.values(current.codes).find(value => value.id === id);
          if (!grant) fail('npc_code_missing', '找不到这段授权码。', 404);
          if (grant.npcId) fail('npc_code_used', '授权码已使用，可在 NPC 列表下架对应角色。', 409);
          if (!grant.revokedAt) {
            grant.revokedAt = Date.now();
            await audit(client, schoolId, userId, 'npc.code.revoke', id, {});
          }
        } else {
          const id = withdraw[1];
          const npc = current.npcs[id];
          if (!npc) fail('npc_missing', '找不到这个 NPC。', 404);
          if (!npc.withdrawnAt) {
            npc.withdrawnAt = Date.now();
            await audit(client, schoolId, userId, 'npc.withdraw', id, {});
          }
        }
      });
      json(res, 200, { ok: true });
      return true;
    },
  };
}
