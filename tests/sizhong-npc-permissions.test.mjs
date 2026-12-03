import assert from 'node:assert/strict';
import test from 'node:test';
import { scope } from '../base/src/platform/permissions.mjs';

const schoolScope = (role, action, org = null) =>
  scope({ member: async () => ({ role }) }, 'sizhong', 'fixture', org, action);

test('school NPC management explicitly allows only owners and moderators', async () => {
  for (const role of ['owner', 'moderator'])
    assert.equal((await schoolScope(role, 'manage-npc')).role, role);

  for (const role of ['student', 'partner', 'affiliate'])
    await assert.rejects(schoolScope(role, 'manage-npc'), {
      status: 403,
      code: 'school_npc_admin_required',
    });

  await assert.rejects(schoolScope('owner', 'manage-npc', 'fixture-org'), {
    status: 403,
    code: 'school_npc_admin_required',
  });
});

test('school management and moderation retain their existing permission boundaries', async () => {
  assert.equal((await schoolScope('owner', 'manage')).role, 'owner');
  await assert.rejects(schoolScope('moderator', 'manage'), { status: 403, code: 'school_owner_required' });
  for (const role of ['owner', 'moderator'])
    assert.equal((await schoolScope(role, 'moderate')).role, role);
  await assert.rejects(schoolScope('student', 'moderate'), { status: 403, code: 'moderation_denied' });
  await assert.rejects(schoolScope('owner', 'manage-npcs'), { status: 403, code: 'scope_action_invalid' });
});
