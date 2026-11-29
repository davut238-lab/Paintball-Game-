import {
  ArenaId,
  BotDifficulty,
  LobbySlot,
  OnlineRoomState,
  PaintSkinId,
  RemotePlayerFireMsg,
  RemotePlayerStateMsg,
  WeaponId,
} from './types';

export interface OnlineLobbyCallbacks {
  onStatusChange: (status: 'idle' | 'connecting' | 'lobby' | 'playing' | 'error', errorMsg?: string) => void;
  onRoomUpdate: (room: OnlineRoomState, localSlotId: string | null) => void;
  onMatchStart: (room: OnlineRoomState, localSlotId: string) => void;
  onBackfillJoin: (slot: LobbySlot, replacedBotName: string, room: OnlineRoomState) => void;
  onBackfillLeave: (slot: LobbySlot, departedName: string, room: OnlineRoomState) => void;
  onRemoteState: (msg: RemotePlayerStateMsg) => void;
  onRemoteFire: (msg: RemotePlayerFireMsg) => void;
}

export class OnlineLobbyClient {
  private ws: WebSocket | null = null;
  private clientId: string | null = null;
  private localSlotId: string | null = null;
  private callbacks: OnlineLobbyCallbacks;
  private connectTimeout: number | null = null;

  constructor(callbacks: OnlineLobbyCallbacks) {
    this.callbacks = callbacks;
  }

  public joinMatchmaking(params: {
    arenaId: ArenaId;
    botDifficulty: BotDifficulty;
    playerName: string;
    weaponId: WeaponId;
    skinId: PaintSkinId;
  }): void {
    this.disconnect();

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      this.callbacks.onStatusChange(
        'error',
        'İnternet bağlantısı yok. Çevrimdışı Antrenman veya Turnuva modunu kullanabilirsin.'
      );
      return;
    }

    this.callbacks.onStatusChange('connecting');

    try {
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const url = `${protocol}//${window.location.host}/ws/lobby`;
      const ws = new WebSocket(url);
      this.ws = ws;

      this.connectTimeout = window.setTimeout(() => {
        if (this.ws && this.ws.readyState !== WebSocket.OPEN) {
          this.disconnect();
          this.callbacks.onStatusChange(
            'error',
            'Lobi sunucusuna ulaşılamadı. Çevrimdışı modda hemen oynayabilirsin.'
          );
        }
      }, 4500);

      ws.onopen = () => {
        if (this.connectTimeout !== null) {
          window.clearTimeout(this.connectTimeout);
          this.connectTimeout = null;
        }
        this.send({
          type: 'lobby:join',
          arenaId: params.arenaId,
          botDifficulty: params.botDifficulty,
          playerName: params.playerName,
          weaponId: params.weaponId,
          skinId: params.skinId,
        });
      };

      ws.onmessage = (event) => {
        if (typeof event.data !== 'string') return;
        let msg: Record<string, unknown>;
        try {
          msg = JSON.parse(event.data) as Record<string, unknown>;
        } catch {
          return;
        }
        const type = typeof msg.type === 'string' ? msg.type : '';

        if (type === 'lobby:welcome' && typeof msg.clientId === 'string') {
          this.clientId = msg.clientId;
          return;
        }

        if (type === 'lobby:joined' && msg.room && typeof msg.slotId === 'string') {
          this.localSlotId = msg.slotId;
          if (typeof msg.clientId === 'string') {
            this.clientId = msg.clientId;
          }
          const room = msg.room as OnlineRoomState;
          this.callbacks.onStatusChange(room.status === 'PLAYING' ? 'playing' : 'lobby');
          this.callbacks.onRoomUpdate(room, this.localSlotId);
          return;
        }

        if (type === 'room:update' && msg.room) {
          const room = msg.room as OnlineRoomState;
          this.callbacks.onRoomUpdate(room, this.localSlotId);
          return;
        }

        if (type === 'room:start' && msg.room && this.localSlotId) {
          const room = msg.room as OnlineRoomState;
          this.callbacks.onStatusChange('playing');
          this.callbacks.onRoomUpdate(room, this.localSlotId);
          this.callbacks.onMatchStart(room, this.localSlotId);
          return;
        }

        if (type === 'room:backfill_join' && msg.slot && msg.room) {
          const slot = msg.slot as LobbySlot;
          const replacedBotName =
            typeof msg.replacedBotName === 'string' ? msg.replacedBotName : 'Bot';
          const room = msg.room as OnlineRoomState;
          this.callbacks.onRoomUpdate(room, this.localSlotId);
          this.callbacks.onBackfillJoin(slot, replacedBotName, room);
          return;
        }

        if (type === 'room:backfill_leave' && msg.slot && msg.room) {
          const slot = msg.slot as LobbySlot;
          const departedName =
            typeof msg.departedName === 'string' ? msg.departedName : 'Oyuncu';
          const room = msg.room as OnlineRoomState;
          this.callbacks.onRoomUpdate(room, this.localSlotId);
          this.callbacks.onBackfillLeave(slot, departedName, room);
          return;
        }

        if (type === 'player:state' && typeof msg.slotId === 'string') {
          this.callbacks.onRemoteState(msg as unknown as RemotePlayerStateMsg);
          return;
        }

        if (type === 'player:fire' && typeof msg.slotId === 'string') {
          this.callbacks.onRemoteFire(msg as unknown as RemotePlayerFireMsg);
          return;
        }

        if (type === 'lobby:error') {
          this.callbacks.onStatusChange(
            'error',
            typeof msg.message === 'string' ? msg.message : 'Lobi hatası oluştu.'
          );
        }
      };

      ws.onerror = () => {
        if (this.connectTimeout !== null) {
          window.clearTimeout(this.connectTimeout);
          this.connectTimeout = null;
        }
        this.callbacks.onStatusChange(
          'error',
          'Bağlantı kurulamadı. Çevrimdışı modda botlarla kesintisiz oynayabilirsin.'
        );
      };

      ws.onclose = () => {
        if (this.connectTimeout !== null) {
          window.clearTimeout(this.connectTimeout);
          this.connectTimeout = null;
        }
        this.ws = null;
      };
    } catch {
      this.callbacks.onStatusChange(
        'error',
        'WebSocket başlatılamadı. Çevrimdışı modda oynayabilirsin.'
      );
    }
  }

  public startNow(): void {
    this.send({ type: 'lobby:start_now' });
  }

  public sendPlayerState(state: Omit<RemotePlayerStateMsg, 'slotId'>): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.send({
      type: 'player:state',
      ...state,
    });
  }

  public sendPlayerFire(fire: Omit<RemotePlayerFireMsg, 'slotId'>): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.send({
      type: 'player:fire',
      ...fire,
    });
  }

  public sendScoreSync(blueScore: number, redScore: number, matchClockSec: number): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.send({
      type: 'match:score',
      blueScore,
      redScore,
      matchClockSec,
    });
  }

  public getLocalSlotId(): string | null {
    return this.localSlotId;
  }

  public getClientId(): string | null {
    return this.clientId;
  }

  public disconnect(): void {
    if (this.connectTimeout !== null) {
      window.clearTimeout(this.connectTimeout);
      this.connectTimeout = null;
    }
    if (this.ws) {
      try {
        if (this.ws.readyState === WebSocket.OPEN) {
          this.ws.send(JSON.stringify({ type: 'lobby:leave' }));
        }
        this.ws.close();
      } catch {
        // ignore
      }
      this.ws = null;
    }
    this.localSlotId = null;
  }

  private send(payload: Record<string, unknown>): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload));
    }
  }
}
