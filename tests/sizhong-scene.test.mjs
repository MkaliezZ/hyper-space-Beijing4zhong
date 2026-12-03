import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {projectRoot, protocol} from '../src/base.mjs';
import {createCampusNavigation} from '../src/navigation.mjs';
import {campusPlaces} from '../public/campus-places.js';
import {NPC_CAST} from '../src/npc-cast.mjs';

const json = async path => JSON.parse(await readFile(join(projectRoot, path), 'utf8'));
const campus = await json('data/campus.json');
const places = campusPlaces(campus);
const ids = new Set(places.map(place => place.id));
const scene = await json('public/assets/coherent/manifest.json');

test('四中的场景、像素图鉴与服务端使用同一份地图', async () => {
  const {geometryHash,...geometry} = campus;
  assert.equal(campus.id, 'sizhong-beijing');
  assert.equal(geometryHash, protocol.digest(geometry));
  assert.equal(scene.geometryHash, geometryHash);
  assert.equal(scene.buildingCount, 11);
  assert.equal(ids.size, 15);
  assert.deepEqual(new Set(scene.portraits.map(row => row.placeId)), ids);
  const reception = await json('data/reception.json');
  assert.equal(reception.agents[0].agentId, 'sizhong-reception');
  for (const id of ids) assert(reception.knowledge.some(row => row.entityId === id), id);
  assert(!JSON.stringify([campus, reception]).includes('海淀外国语'));
});

test('地图快捷入口、参观路线和六位 NPC 均落在四中地点上', async () => {
  const nav = createCampusNavigation(campus);
  const gate = nav.landmark('main-gate');
  const html = await readFile(join(projectRoot,'public/index.html'),'utf8');
  for (const [,id] of html.matchAll(/data-art-view="([^"]+)"/g)) assert(ids.has(id), id);
  const app = await readFile(join(projectRoot,'public/app.js'),'utf8');
  const stops = app.match(/const tourStops=\[([^\]]+)\]/)[1].matchAll(/'([^']+)'/g);
  for (const [,id] of stops) assert(ids.has(id), id);
  for (const place of places) {
    const route = nav.route(gate.arrivalNode, place.id);
    for (let i=1; i<route.path.length; i++) {
      assert(nav.walking.segmentClear(route.path[i-1].point, route.path[i].point), place.id);
    }
  }
  assert.equal(NPC_CAST.length, 6);
  for (const person of NPC_CAST) {
    assert(ids.has(person.home), person.home);
    assert(person.agentId.startsWith('sizhong-npc-'));
  }
});

test('公开版的全部地点提供原创像素图鉴', async () => {
  const photos = await json('public/assets/place-photos/manifest.json');
  assert.deepEqual(photos, {});
  for (const portrait of scene.portraits) {
    const png = await readFile(join(projectRoot,'public/assets/coherent',portrait.path));
    assert.equal(png.toString('ascii', 1, 4), 'PNG');
  }
});
