import express from 'express';
import http from 'node:http';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { WebSocketServer, WebSocket } from 'ws';
import type { IncomingMessage } from 'node:http';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
const MATCHMAKING_SECONDS = 6; // Guaranteed < 5-10s matchmaking via automatic bot backfill
const MAX_WS_PAYLOAD_BYTES = 4096;
const MAX_MSGS_PER_SECOND = 45;
const WORLD_WIDTH = 1480;
const WORLD_HEIGHT = 840;

const VALID_ARENAS = new Set([
  'bursa_uludag',
  'akdamar_van',
  'training_yard',
  'cqb_hangar',
  'champions_dome',
]);

const VALID_WEAPONS = new Set([
  'standard',
  'smg',
  'burst',
  'scatter',
  'sniper',
  'dual',
  'lmg',
  'rail',
]);

const VALID_SKINS = new Set(['cobalt', 'aqua', 'emerald', 'gold', 'violet']);
const VALID_DIFFICULTIES = new Set(['rookie', 'amateur', 'pro']);

const BOT_BLUE_NAMES = ['Bot Arda', 'Bot Ece', 'Bot Kerem', 'Bot Mert'];
const BOT_RED_NAMES = ['Bot Demir', 'Bot Kaan', 'Bot Sarp', 'Bot Tuna'];
const SLOT_ROLES: Array<'rusher' | 'flanker' | 'support'> = [
  'rusher',
  'flanker',
  'support',
  'flanker',
];
const BOT_BLUE_WEAPONS = ['standard', 'smg', 'sniper', 'burst'];
const BOT_RED_WEAPONS = ['burst', 'sniper', 'scatter', 'smg'];

interface LobbySlot {
  slotId: string;
  team: 'blue' | 'red';
  index: number;
  kind: 'human' | 'bot';
  clientId?: string;
  name: string;
  weaponId: string;
  skinId: string;
  role: 'rusher' | 'flanker' | 'support';
}

interface RoomState {
  roomId: string;
  arenaId: string;
  botDifficulty: string;
  status: 'MATCHMAKING' | 'PLAYING';
  countdownSec: number;
  maxCountdownSec: number;
  blueScore: number;
  redScore: number;
  matchClockSec: number;
  slots: LobbySlot[];
  clients: Map<string, { ws: WebSocket; slotId: string; name: string }>;
  countdownInterval: ReturnType<typeof setInterval> | null;
  lastActivityMs: number;
}

interface ClientMeta {
  clientId: string;
  roomId: string | null;
  msgCount: number;
  windowStartMs: number;
}

const rooms = new Map<string, RoomState>();
const clientMetaMap = new WeakMap<WebSocket, ClientMeta>();

function sanitizeName(raw: unknown, fallback: string): string {
  if (typeof raw !== 'string') return fallback;
  const cleaned = raw
    .replace(/[<>&"'`\\]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 18);
  return cleaned.length >= 2 ? cleaned : fallback;
}

function clampFinite(val: unknown, min: number, max: number, fallback: number): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.max(min, Math.min(max, val));
}

function createInitialSlots(): LobbySlot[] {
  const slots: LobbySlot[] = [];
  for (let i = 0; i < 4; i++) {
    slots.push({
      slotId: `blue_${i}`,
      team: 'blue',
      index: i,
      kind: 'bot',
      name: BOT_BLUE_NAMES[i],
      weaponId: BOT_BLUE_WEAPONS[i],
      skinId: 'cobalt',
      role: SLOT_ROLES[i],
    });
  }
  for (let i = 0; i < 4; i++) {
    slots.push({
      slotId: `red_${i}`,
      team: 'red',
      index: i,
      kind: 'bot',
      name: BOT_RED_NAMES[i],
      weaponId: BOT_RED_WEAPONS[i],
      skinId: 'cobalt',
      role: SLOT_ROLES[i],
    });
  }
  return slots;
}

function serializeRoom(room: RoomState) {
  return {
    roomId: room.roomId,
    arenaId: room.arenaId,
    botDifficulty: room.botDifficulty,
    status: room.status,
    countdownSec: room.countdownSec,
    maxCountdownSec: room.maxCountdownSec,
    blueScore: room.blueScore,
    redScore: room.redScore,
    matchClockSec: room.matchClockSec,
    slots: room.slots.map((s) => ({
      slotId: s.slotId,
      team: s.team,
      index: s.index,
      kind: s.kind,
      clientId: s.clientId,
      name: s.name,
      weaponId: s.weaponId,
      skinId: s.skinId,
      role: s.role,
    })),
  };
}

function safeSend(ws: WebSocket, payload: Record<string, unknown>): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function broadcastRoom(room: RoomState, payload: Record<string, unknown>, excludeClientId?: string): void {
  const encoded = JSON.stringify(payload);
  for (const [cid, client] of room.clients) {
    if (excludeClientId && cid === excludeClientId) continue;
    if (client.ws.readyState === WebSocket.OPEN) {
      client.ws.send(encoded);
    }
  }
}

function pickBotSlotToReplace(room: RoomState): LobbySlot | null {
  const blueHumans = room.slots.filter((s) => s.team === 'blue' && s.kind === 'human').length;
  const redHumans = room.slots.filter((s) => s.team === 'red' && s.kind === 'human').length;
  // First player always takes blue_0 so single human players start on Blue Team;
  // subsequent humans balance evenly between Red and Blue teams.
  const preferredTeam: 'blue' | 'red' = blueHumans <= redHumans ? 'blue' : 'red';
  const primary = room.slots.find((s) => s.team === preferredTeam && s.kind === 'bot');
  if (primary) return primary;
  return room.slots.find((s) => s.kind === 'bot') ?? null;
}

function startRoomCountdown(room: RoomState): void {
  if (room.countdownInterval) {
    clearInterval(room.countdownInterval);
  }
  room.countdownInterval = setInterval(() => {
    if (room.clients.size === 0) {
      cleanupRoom(room.roomId);
      return;
    }
    if (room.status !== 'MATCHMAKING') {
      if (room.countdownInterval) {
        clearInterval(room.countdownInterval);
        room.countdownInterval = null;
      }
      return;
    }

    room.countdownSec = Math.max(0, room.countdownSec - 1);
    const allHumansFull = room.slots.every((s) => s.kind === 'human');

    if (room.countdownSec <= 0 || allHumansFull) {
      room.status = 'PLAYING';
      room.countdownSec = 0;
      if (room.countdownInterval) {
        clearInterval(room.countdownInterval);
        room.countdownInterval = null;
      }
      broadcastRoom(room, {
        type: 'room:start',
        room: serializeRoom(room),
      });
    } else {
      broadcastRoom(room, {
        type: 'room:update',
        room: serializeRoom(room),
      });
    }
  }, 1000);
}

function cleanupRoom(roomId: string): void {
  const room = rooms.get(roomId);
  if (!room) return;
  if (room.countdownInterval) {
    clearInterval(room.countdownInterval);
    room.countdownInterval = null;
  }
  rooms.delete(roomId);
}

function leaveCurrentRoom(ws: WebSocket, meta: ClientMeta): void {
  if (!meta.roomId) return;
  const room = rooms.get(meta.roomId);
  meta.roomId = null;
  if (!room) return;

  const clientInfo = room.clients.get(meta.clientId);
  room.clients.delete(meta.clientId);

  if (clientInfo) {
    const slot = room.slots.find((s) => s.slotId === clientInfo.slotId);
    if (slot && slot.clientId === meta.clientId) {
      const botName =
        slot.team === 'blue'
          ? BOT_BLUE_NAMES[slot.index] ?? `Bot Mavi ${slot.index + 1}`
          : BOT_RED_NAMES[slot.index] ?? `Bot Kırmızı ${slot.index + 1}`;
      const botWeapon =
        slot.team === 'blue'
          ? BOT_BLUE_WEAPONS[slot.index] ?? 'standard'
          : BOT_RED_WEAPONS[slot.index] ?? 'standard';
      const departedName = slot.name;
      slot.kind = 'bot';
      delete slot.clientId;
      slot.name = botName;
      slot.weaponId = botWeapon;
      slot.skinId = 'cobalt';

      if (room.clients.size > 0) {
        broadcastRoom(room, {
          type: 'room:backfill_leave',
          slot: { ...slot },
          departedName,
          room: serializeRoom(room),
        });
      }
    }
  }

  if (room.clients.size === 0) {
    cleanupRoom(room.roomId);
  }
}

function findOrCreateRoom(arenaId: string, botDifficulty: string): RoomState {
  // Prefer an existing room with an open bot slot (MATCHMAKING first, then live PLAYING backfill!)
  let bestRoom: RoomState | null = null;
  for (const room of rooms.values()) {
    const hasBotSlot = room.slots.some((s) => s.kind === 'bot');
    if (!hasBotSlot) continue;
    if (room.arenaId === arenaId) {
      if (room.status === 'MATCHMAKING') {
        return room;
      }
      if (!bestRoom) {
        bestRoom = room;
      }
    }
  }
  if (bestRoom) return bestRoom;

  // Also backfill into any active room if exact arena has no peers and user wants fast match
  const roomId = `oda_${crypto.randomBytes(3).toString('hex')}`;
  const room: RoomState = {
    roomId,
    arenaId,
    botDifficulty,
    status: 'MATCHMAKING',
    countdownSec: MATCHMAKING_SECONDS,
    maxCountdownSec: MATCHMAKING_SECONDS,
    blueScore: 0,
    redScore: 0,
    matchClockSec: 300,
    slots: createInitialSlots(),
    clients: new Map(),
    countdownInterval: null,
    lastActivityMs: Date.now(),
  };
  rooms.set(roomId, room);
  startRoomCountdown(room);
  return room;
}

async function startServer(): Promise<void> {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '16kb' }));

  // Lightweight read-only lobby status endpoint for UI room counter
  app.get('/api/lobbies', (_req, res) => {
    const activeRooms = Array.from(rooms.values()).map((r) => ({
      roomId: r.roomId,
      arenaId: r.arenaId,
      status: r.status,
      countdownSec: r.countdownSec,
      humans: r.slots.filter((s) => s.kind === 'human').length,
      bots: r.slots.filter((s) => s.kind === 'bot').length,
    }));
    res.json({
      onlineRooms: activeRooms.length,
      totalHumans: activeRooms.reduce((acc, r) => acc + r.humans, 0),
      rooms: activeRooms.slice(0, 12),
    });
  });

  const httpServer = http.createServer(app);

  // Real WebSocket server for Hybrid Lobby matchmaking & live bot-to-human backfill
  const wss = new WebSocketServer({
    server: httpServer,
    path: '/ws/lobby',
    maxPayload: MAX_WS_PAYLOAD_BYTES,
  });

  wss.on('connection', (ws: WebSocket, _req: IncomingMessage) => {
    const clientId = crypto.randomUUID();
    const meta: ClientMeta = {
      clientId,
      roomId: null,
      msgCount: 0,
      windowStartMs: Date.now(),
    };
    clientMetaMap.set(ws, meta);

    safeSend(ws, {
      type: 'lobby:welcome',
      clientId,
    });

    ws.on('message', (raw) => {
      const now = Date.now();
      if (now - meta.windowStartMs > 1000) {
        meta.windowStartMs = now;
        meta.msgCount = 0;
      }
      meta.msgCount += 1;
      if (meta.msgCount > MAX_MSGS_PER_SECOND) {
        return;
      }

      let msg: Record<string, unknown>;
      try {
        const text = typeof raw === 'string' ? raw : raw.toString('utf8');
        if (text.length > MAX_WS_PAYLOAD_BYTES) return;
        const parsed = JSON.parse(text);
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return;
        msg = parsed as Record<string, unknown>;
      } catch {
        return;
      }

      const type = typeof msg.type === 'string' ? msg.type : '';

      if (type === 'lobby:join') {
        leaveCurrentRoom(ws, meta);
        const arenaId =
          typeof msg.arenaId === 'string' && VALID_ARENAS.has(msg.arenaId)
            ? msg.arenaId
            : 'akdamar_van';
        const botDifficulty =
          typeof msg.botDifficulty === 'string' && VALID_DIFFICULTIES.has(msg.botDifficulty)
            ? msg.botDifficulty
            : 'amateur';
        const weaponId =
          typeof msg.weaponId === 'string' && VALID_WEAPONS.has(msg.weaponId)
            ? msg.weaponId
            : 'standard';
        const skinId =
          typeof msg.skinId === 'string' && VALID_SKINS.has(msg.skinId)
            ? msg.skinId
            : 'cobalt';
        const playerName = sanitizeName(msg.playerName, `Oyuncu-${clientId.slice(0, 4).toUpperCase()}`);

        const room = findOrCreateRoom(arenaId, botDifficulty);
        const targetSlot = pickBotSlotToReplace(room);
        if (!targetSlot) {
          safeSend(ws, { type: 'lobby:error', message: 'Oda dolu, yeniden deneniyor.' });
          return;
        }

        const replacedBotName = targetSlot.name;
        targetSlot.kind = 'human';
        targetSlot.clientId = clientId;
        targetSlot.name = playerName;
        targetSlot.weaponId = weaponId;
        targetSlot.skinId = skinId;

        room.clients.set(clientId, { ws, slotId: targetSlot.slotId, name: playerName });
        room.lastActivityMs = now;
        meta.roomId = room.roomId;

        const serialized = serializeRoom(room);
        safeSend(ws, {
          type: 'lobby:joined',
          clientId,
          slotId: targetSlot.slotId,
          room: serialized,
        });

        if (room.status === 'PLAYING') {
          // Live mid-match backfill! Notify existing players that a real player replaced a bot.
          broadcastRoom(
            room,
            {
              type: 'room:backfill_join',
              slot: { ...targetSlot },
              replacedBotName,
              room: serialized,
            },
            clientId
          );
          safeSend(ws, {
            type: 'room:start',
            room: serialized,
          });
        } else {
          broadcastRoom(
            room,
            {
              type: 'room:update',
              room: serialized,
            },
            clientId
          );
          // If room is full of real players, launch immediately without waiting!
          if (room.slots.every((s) => s.kind === 'human')) {
            room.status = 'PLAYING';
            room.countdownSec = 0;
            if (room.countdownInterval) {
              clearInterval(room.countdownInterval);
              room.countdownInterval = null;
            }
            broadcastRoom(room, {
              type: 'room:start',
              room: serializeRoom(room),
            });
          }
        }
        return;
      }

      if (type === 'lobby:start_now') {
        if (!meta.roomId) return;
        const room = rooms.get(meta.roomId);
        if (!room || room.status !== 'MATCHMAKING') return;
        room.status = 'PLAYING';
        room.countdownSec = 0;
        if (room.countdownInterval) {
          clearInterval(room.countdownInterval);
          room.countdownInterval = null;
        }
        broadcastRoom(room, {
          type: 'room:start',
          room: serializeRoom(room),
        });
        return;
      }

      if (type === 'lobby:leave') {
        leaveCurrentRoom(ws, meta);
        return;
      }

      if (type === 'player:state') {
        if (!meta.roomId) return;
        const room = rooms.get(meta.roomId);
        if (!room || room.status !== 'PLAYING') return;
        const clientInfo = room.clients.get(meta.clientId);
        if (!clientInfo) return;

        room.lastActivityMs = now;
        const weaponId =
          typeof msg.weaponId === 'string' && VALID_WEAPONS.has(msg.weaponId)
            ? msg.weaponId
            : 'standard';

        broadcastRoom(
          room,
          {
            type: 'player:state',
            slotId: clientInfo.slotId,
            x: clampFinite(msg.x, 0, WORLD_WIDTH, 120),
            y: clampFinite(msg.y, 0, WORLD_HEIGHT, 420),
            vx: clampFinite(msg.vx, -650, 650, 0),
            vy: clampFinite(msg.vy, -650, 650, 0),
            aimAngle: clampFinite(msg.aimAngle, -Math.PI * 2, Math.PI * 2, 0),
            aimPitch: clampFinite(msg.aimPitch, -1.2, 1.2, 0),
            crouching: Boolean(msg.crouching),
            hp: Math.round(clampFinite(msg.hp, 0, 5, 3)),
            alive: Boolean(msg.alive),
            weaponId,
          },
          meta.clientId
        );
        return;
      }

      if (type === 'player:fire') {
        if (!meta.roomId) return;
        const room = rooms.get(meta.roomId);
        if (!room || room.status !== 'PLAYING') return;
        const clientInfo = room.clients.get(meta.clientId);
        if (!clientInfo) return;

        const weaponId =
          typeof msg.weaponId === 'string' && VALID_WEAPONS.has(msg.weaponId)
            ? msg.weaponId
            : 'standard';
        broadcastRoom(
          room,
          {
            type: 'player:fire',
            slotId: clientInfo.slotId,
            aimAngle: clampFinite(msg.aimAngle, -Math.PI * 2, Math.PI * 2, 0),
            aimPitch: clampFinite(msg.aimPitch, -1.2, 1.2, 0),
            weaponId,
          },
          meta.clientId
        );
        return;
      }

      if (type === 'match:score') {
        if (!meta.roomId) return;
        const room = rooms.get(meta.roomId);
        if (!room || room.status !== 'PLAYING') return;
        room.blueScore = Math.round(clampFinite(msg.blueScore, 0, 99, room.blueScore));
        room.redScore = Math.round(clampFinite(msg.redScore, 0, 99, room.redScore));
        room.matchClockSec = Math.round(clampFinite(msg.matchClockSec, 0, 600, room.matchClockSec));
      }
    });

    ws.on('close', () => {
      leaveCurrentRoom(ws, meta);
    });

    ws.on('error', () => {
      leaveCurrentRoom(ws, meta);
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Paintball Arena server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
