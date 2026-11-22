import { WALL_THICKNESS, WORLD_HEIGHT, WORLD_WIDTH } from './arenas';
import { BunkerDef, Paintball, TeamId, Vec2 } from './types';

export interface CollisionResult {
  hit: boolean;
  pushX: number;
  pushY: number;
  nx: number;
  ny: number;
}

export function getDoritoVertices(bunker: BunkerDef): [Vec2, Vec2, Vec2] {
  const rot = bunker.rotation ?? 0;
  const r = bunker.w * 0.54;
  const pts: Vec2[] = [];
  for (let i = 0; i < 3; i++) {
    const a = rot + (i * Math.PI * 2) / 3;
    pts.push({
      x: bunker.x + Math.cos(a) * r,
      y: bunker.y + Math.sin(a) * r,
    });
  }
  return [pts[0], pts[1], pts[2]];
}

function closestPointOnSegment(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number
): Vec2 {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-6) return { x: ax, y: ay };
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lenSq));
  return { x: ax + t * dx, y: ay + t * dy };
}

function pointInTriangle(p: Vec2, a: Vec2, b: Vec2, c: Vec2): boolean {
  const d1 = (p.x - b.x) * (a.y - b.y) - (a.x - b.x) * (p.y - b.y);
  const d2 = (p.x - c.x) * (b.y - c.y) - (b.x - c.x) * (p.y - c.y);
  const d3 = (p.x - a.x) * (c.y - a.y) - (c.x - a.x) * (p.y - a.y);
  const hasNeg = d1 < 0 || d2 < 0 || d3 < 0;
  const hasPos = d1 > 0 || d2 > 0 || d3 > 0;
  return !(hasNeg && hasPos);
}

export function resolveCircleBunkerCollision(
  cx: number,
  cy: number,
  radius: number,
  bunker: BunkerDef
): CollisionResult {
  if (
    bunker.kind === 'circle' ||
    bunker.kind === 'barrel' ||
    bunker.kind === 'rock' ||
    bunker.kind === 'tree'
  ) {
    const br = bunker.w * 0.5;
    const dx = cx - bunker.x;
    const dy = cy - bunker.y;
    const distSq = dx * dx + dy * dy;
    const minDist = radius + br;
    if (distSq >= minDist * minDist) {
      return { hit: false, pushX: 0, pushY: 0, nx: 0, ny: 0 };
    }
    const dist = Math.sqrt(distSq) || 0.001;
    const nx = dx / dist;
    const ny = dy / dist;
    const overlap = minDist - dist;
    return { hit: true, pushX: nx * overlap, pushY: ny * overlap, nx, ny };
  }

  if (bunker.kind === 'dorito') {
    const [v0, v1, v2] = getDoritoVertices(bunker);
    const edges: Array<[Vec2, Vec2]> = [
      [v0, v1],
      [v1, v2],
      [v2, v0],
    ];
    const inside = pointInTriangle({ x: cx, y: cy }, v0, v1, v2);
    let bestDistSq = Infinity;
    let bestPt: Vec2 = v0;

    for (const [a, b] of edges) {
      const pt = closestPointOnSegment(cx, cy, a.x, a.y, b.x, b.y);
      const dx = cx - pt.x;
      const dy = cy - pt.y;
      const dSq = dx * dx + dy * dy;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestPt = pt;
      }
    }

    const bestDist = Math.sqrt(bestDistSq);
    if (!inside && bestDist >= radius) {
      return { hit: false, pushX: 0, pushY: 0, nx: 0, ny: 0 };
    }

    if (inside) {
      const dx = bestPt.x - cx;
      const dy = bestPt.y - cy;
      const len = Math.sqrt(dx * dx + dy * dy) || 1;
      const nx = dx / len;
      const ny = dy / len;
      const overlap = bestDist + radius;
      return { hit: true, pushX: nx * overlap, pushY: ny * overlap, nx, ny };
    } else {
      const dx = cx - bestPt.x;
      const dy = cy - bestPt.y;
      const len = bestDist || 1;
      const nx = dx / len;
      const ny = dy / len;
      const overlap = radius - bestDist;
      return { hit: true, pushX: nx * overlap, pushY: ny * overlap, nx, ny };
    }
  }

  // 'rect', 'snake', or 'crate' (oriented bounding box)
  const rot = bunker.rotation ?? 0;
  const cos = Math.cos(-rot);
  const sin = Math.sin(-rot);
  const dx = cx - bunker.x;
  const dy = cy - bunker.y;
  const localX = dx * cos - dy * sin;
  const localY = dx * sin + dy * cos;

  const hw = bunker.w * 0.5;
  const hh = bunker.h * 0.5;
  const clampedX = Math.max(-hw, Math.min(hw, localX));
  const clampedY = Math.max(-hh, Math.min(hh, localY));

  const diffX = localX - clampedX;
  const diffY = localY - clampedY;
  const distSq = diffX * diffX + diffY * diffY;

  if (distSq >= radius * radius) {
    return { hit: false, pushX: 0, pushY: 0, nx: 0, ny: 0 };
  }

  let lnx = 0;
  let lny = 0;
  let overlap = 0;

  if (distSq < 1e-6) {
    const penX = hw - Math.abs(localX);
    const penY = hh - Math.abs(localY);
    if (penX < penY) {
      lnx = localX >= 0 ? 1 : -1;
      overlap = penX + radius;
    } else {
      lny = localY >= 0 ? 1 : -1;
      overlap = penY + radius;
    }
  } else {
    const dist = Math.sqrt(distSq);
    lnx = diffX / dist;
    lny = diffY / dist;
    overlap = radius - dist;
  }

  const invCos = Math.cos(rot);
  const invSin = Math.sin(rot);
  const nx = lnx * invCos - lny * invSin;
  const ny = lnx * invSin + lny * invCos;

  return { hit: true, pushX: nx * overlap, pushY: ny * overlap, nx, ny };
}

export function pointHitsAnyBunker(
  x: number,
  y: number,
  radius: number,
  bunkers: BunkerDef[]
): BunkerDef | null {
  for (let i = 0; i < bunkers.length; i++) {
    const b = bunkers[i];
    const maxDim = Math.max(b.w, b.h) * 0.72 + radius;
    if (Math.abs(x - b.x) > maxDim || Math.abs(y - b.y) > maxDim) continue;
    const res = resolveCircleBunkerCollision(x, y, radius, b);
    if (res.hit) return b;
  }
  return null;
}

export function hasLineOfSight(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  bunkers: BunkerDef[]
): boolean {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const dist = Math.hypot(dx, dy);
  if (dist < 10) return true;
  const steps = Math.ceil(dist / 16);
  const stepX = dx / steps;
  const stepY = dy / steps;
  for (let s = 1; s < steps; s++) {
    const px = x1 + stepX * s;
    const py = y1 + stepY * s;
    if (pointHitsAnyBunker(px, py, 3, bunkers)) {
      return false;
    }
  }
  return true;
}

export function hasStandingLineOfSight(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  bunkers: BunkerDef[]
): boolean {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const dist = Math.hypot(dx, dy);
  if (dist < 10) return true;
  const steps = Math.ceil(dist / 16);
  const stepX = dx / steps;
  const stepY = dy / steps;
  for (let s = 1; s < steps; s++) {
    const px = x1 + stepX * s;
    const py = y1 + stepY * s;
    const hit = pointHitsAnyBunker(px, py, 3, bunkers);
    // Standing operators can see and shoot over waist-high cover (tire stacks, spools, barrels, low logs)
    if (hit && hit.tall) {
      return false;
    }
  }
  return true;
}

export function clampToField(x: number, y: number, radius: number): Vec2 {
  return {
    x: Math.max(WALL_THICKNESS + radius, Math.min(WORLD_WIDTH - WALL_THICKNESS - radius, x)),
    y: Math.max(WALL_THICKNESS + radius, Math.min(WORLD_HEIGHT - WALL_THICKNESS - radius, y)),
  };
}

export interface FindCoverOptions {
  urgentUnderFire?: boolean;
  occupiedPositions?: Vec2[];
}

export function findCoverPosition(
  botX: number,
  botY: number,
  threatX: number,
  threatY: number,
  bunkers: BunkerDef[],
  team: TeamId,
  aggression: number,
  options?: FindCoverOptions
): { x: number; y: number; bunkerId: string; isTallCover: boolean; bunkerKind: BunkerDef['kind'] } {
  const urgent = options?.urgentUnderFire ?? false;
  const occupied = options?.occupiedPositions;

  let bestScore = -Infinity;
  let bestX = botX;
  let bestY = botY;
  let bestId = bunkers[0]?.id ?? '';
  let bestTall = bunkers[0]?.tall ?? true;
  let bestKind: BunkerDef['kind'] = bunkers[0]?.kind ?? 'hut';

  for (const b of bunkers) {
    const dx = b.x - threatX;
    const dy = b.y - threatY;
    const dist = Math.hypot(dx, dy) || 1;
    const nx = dx / dist;
    const ny = dy / dist;

    // Tuck tightly behind the safe shadow face of the bunker (away from threat)
    const standOff = Math.max(b.w, b.h) * 0.54 + 21;
    const rawX = b.x + nx * standOff;
    const rawY = b.y + ny * standOff;
    const clamped = clampToField(rawX, rawY, 22);

    if (pointHitsAnyBunker(clamped.x, clamped.y, 17, bunkers)) continue;

    const distFromBot = Math.hypot(clamped.x - botX, clamped.y - botY);
    const forwardProgress =
      team === 'blue' ? clamped.x / WORLD_WIDTH : 1 - clamped.x / WORLD_WIDTH;

    const distToThreat = Math.hypot(clamped.x - threatX, clamped.y - threatY);
    const idealDist = urgent ? 360 : aggression > 0.65 ? 265 : 405;
    const distPenalty = Math.abs(distToThreat - idealDist) * (urgent ? 0.14 : 0.24);

    // Strongly verify that this cover actually breaks direct line of sight from the shooter
    const blocksLos = !hasLineOfSight(clamped.x, clamped.y, threatX, threatY, bunkers);
    const losBonus = blocksLos ? (urgent ? 210 : 135) : -120;

    // Prioritize wooden huts (ahşap kulübe) & tire stacks (lastik yığını), then solid barricades & spools
    const bunkerCoverBonus =
      b.kind === 'tree'
        ? urgent
          ? -120
          : -65
        : b.kind === 'hut'
          ? 96
          : b.kind === 'tires'
            ? 92
            : b.kind === 'shield'
              ? 74
              : b.kind === 'spool' || b.kind === 'crate' || b.kind === 'concrete'
                ? 60
                : b.kind === 'barrel' || b.kind === 'log' || b.kind === 'rock'
                  ? 48
                  : b.tall
                    ? 36
                    : 18;

    // Spread bots across different huts & tire stacks instead of stacking on the same cover
    let crowdPenalty = 0;
    if (occupied) {
      for (let i = 0; i < occupied.length; i++) {
        const od = Math.hypot(clamped.x - occupied[i].x, clamped.y - occupied[i].y);
        if (od < 72) {
          crowdPenalty += (72 - od) * 2.4;
        }
      }
    }

    const proximityWeight = urgent ? 1.18 : 0.56;
    const progressWeight = urgent ? 55 : 180 + aggression * 175;

    const score =
      forwardProgress * progressWeight -
      distFromBot * proximityWeight -
      distPenalty +
      losBonus +
      bunkerCoverBonus -
      crowdPenalty;

    if (score > bestScore) {
      bestScore = score;
      bestX = clamped.x;
      bestY = clamped.y;
      bestId = b.id;
      bestTall = b.tall;
      bestKind = b.kind;
    }
  }

  return { x: bestX, y: bestY, bunkerId: bestId, isTallCover: bestTall, bunkerKind: bestKind };
}

/**
 * Checks whether an enemy paintball is heading directly toward a bot within ~0.32s,
 * returning a perpendicular evade vector so AI bots actively dodge incoming fire!
 */
export function findIncomingDodgeVector(
  botX: number,
  botY: number,
  botTeam: TeamId,
  paintballs: Paintball[]
): Vec2 | null {
  let closestDist = 175;
  let dodgeVec: Vec2 | null = null;

  for (let i = 0; i < paintballs.length; i++) {
    const pb = paintballs[i];
    if (!pb.alive || pb.team === botTeam) continue;

    const rx = botX - pb.x;
    const ry = botY - pb.y;
    const dist = Math.hypot(rx, ry);
    if (dist > closestDist || dist < 12) continue;

    const speed = Math.hypot(pb.vx, pb.vy) || 1;
    const dirX = pb.vx / speed;
    const dirY = pb.vy / speed;

    // Projection along projectile velocity
    const forward = rx * dirX + ry * dirY;
    if (forward <= 0) continue; // already passed

    // Perpendicular miss distance
    const perp = rx * -dirY + ry * dirX;
    if (Math.abs(perp) < 34) {
      closestDist = dist;
      const sign = perp >= 0 ? 1 : -1;
      dodgeVec = { x: -dirY * sign, y: dirX * sign };
    }
  }

  return dodgeVec;
}
