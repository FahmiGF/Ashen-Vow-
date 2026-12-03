import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { GODOT_MULTIPLAYER_CONFIG, godotHostInfo, COOP_MAX_PLAYERS } from '../src/coop.js';
import { GAME_VERSION } from '../src/version.js';

const readGodot = (rel) => readFileSync(new URL(`../godot/${rel}`, import.meta.url), 'utf8');
const hasGodot = (rel) => existsSync(new URL(`../godot/${rel}`, import.meta.url));

test('GODOT_MULTIPLAYER_CONFIG & godotHostInfo expose valid ENet host metadata', () => {
  assert.equal(GODOT_MULTIPLAYER_CONFIG.engine, 'Godot 4.7');
  assert.equal(GODOT_MULTIPLAYER_CONFIG.transport, 'ENetMultiplayerPeer');
  assert.equal(GODOT_MULTIPLAYER_CONFIG.defaultPort, 7000);
  assert.equal(GODOT_MULTIPLAYER_CONFIG.maxPlayers, COOP_MAX_PLAYERS);
  assert.equal(GODOT_MULTIPLAYER_CONFIG.protocolVersion, `v${GAME_VERSION}`);
  assert.equal(GODOT_MULTIPLAYER_CONFIG.mainScene, 'res://scenes/lobby.tscn');

  const custom = godotHostInfo({ host: '192.168.1.40', port: 7777, maxPlayers: 3 });
  assert.equal(custom.host, '192.168.1.40');
  assert.equal(custom.port, 7777);
  assert.equal(custom.maxPlayers, 3);
  assert.equal(custom.enetAddress, '192.168.1.40:7777');
  assert.equal(custom.headlessHostCmd, 'godot --headless --path godot -- --server --port=7777');

  const fallbackPort = godotHostInfo({ host: '', port: 80 });
  assert.equal(fallbackPort.host, '127.0.0.1');
  assert.equal(fallbackPort.port, 7000);
});

test('Godot 4.7 multiplayer project files, autoloads and scenes exist and are wired', () => {
  for (const rel of [
    'project.godot',
    'export_presets.cfg',
    'scripts/network_manager.gd',
    'scripts/lobby.gd',
    'scripts/player.gd',
    'scripts/world.gd',
    'scenes/lobby.tscn',
    'scenes/player.tscn',
    'scenes/world.tscn',
  ]) {
    assert.ok(hasGodot(rel), `missing godot/${rel}`);
  }

  const projectCfg = readGodot('project.godot');
  assert.match(projectCfg, /run\/main_scene="res:\/\/scenes\/lobby\.tscn"/);
  assert.match(projectCfg, /NetworkManager="\*res:\/\/scripts\/network_manager\.gd"/);

  const net = readGodot('scripts/network_manager.gd');
  assert.match(net, /ENetMultiplayerPeer\.new\(\)/);
  assert.match(net, new RegExp(`PROTOCOL_VERSION := "v${GAME_VERSION.replace(/\./g, '\\.')}"`));
  assert.match(net, /auth_callback/);
  assert.match(net, /@rpc\("authority", "call_local", "reliable"\)/);
  assert.match(net, /OfflineMultiplayerPeer\.new\(\)/);

  const playerScript = readGodot('scripts/player.gd');
  assert.match(playerScript, /set_multiplayer_authority\(name\.to_int\(\)\)/);
  assert.match(playerScript, /@rpc\("any_peer", "call_local", "reliable"\)/);

  const playerScene = readGodot('scenes/player.tscn');
  assert.match(playerScene, /SceneReplicationConfig/);
  assert.match(playerScene, /MultiplayerSynchronizer/);

  const worldScene = readGodot('scenes/world.tscn');
  assert.match(worldScene, /MultiplayerSpawner/);
  assert.match(worldScene, /res:\/\/scenes\/player\.tscn/);
});
