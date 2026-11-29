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

export const HUT_WALL_THICKNESS_2D = 5.0; // 0.20m thick real timber/log wall
export const HUT_DOOR_HALF_RATIO = 0.4; // 80% wide rear doorway (~2.6m wide) for snag-free walk-in/out
export const HUT_WINDOW_HALF_RATIO = 0.28; // 56% wide battle windows on front, left & right walls (~1.9m wide)
export const HUT_WINDOW_SILL_M = 1.06; // Chest/waist sill: crouching (eye 1.02m) gets full hard cover
export const HUT_WINDOW_TOP_M = 1.92; // Tall window lintel: standing eye (1.62m) & muzzle (~1.52m) shoot cleanly out
export const HUT_DOOR_TOP_M = 2.22; // Tall doorway header clearance
export const HUT_EAVE_HEIGHT_M = 2.42; // Comfortable interior ceiling headroom

interface LocalBox {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

function resolveCircleLocalBox(
  lx: number,
  ly: number,
  radius: number,
  box: LocalBox
): { hit: boolean; pushX: number; pushY: number; nx: number; ny: number } {
  const clampedX = Math.max(box.minX, Math.min(box.maxX, lx));
  const clampedY = Math.max(box.minY, Math.min(box.maxY, ly));
  const diffX = lx - clampedX;
  const diffY = ly - clampedY;
  const distSq = diffX * diffX + diffY * diffY;

  if (distSq >= radius * radius) {
    return { hit: false, pushX: 0, pushY: 0, nx: 0, ny: 0 };
  }

  if (distSq < 1e-6) {
    const penL = lx - box.minX;
    const penR = box.maxX - lx;
    const penB = ly - box.minY;
    const penT = box.maxY - ly;
    const minPen = Math.min(penL, penR, penB, penT);
    if (minPen === penL) return { hit: true, pushX: -(penL + radius), pushY: 0, nx: -1, ny: 0 };
    if (minPen === penR) return { hit: true, pushX: penR + radius, pushY: 0, nx: 1, ny: 0 };
    if (minPen === penB) return { hit: true, pushX: 0, pushY: -(penB + radius), nx: 0, ny: -1 };
    return { hit: true, pushX: 0, pushY: penT + radius, nx: 0, ny: 1 };
  }

  const dist = Math.sqrt(distSq);
  const nx = diffX / dist;
  const ny = diffY / dist;
  const overlap = radius - dist;
  return { hit: true, pushX: nx * overlap, pushY: ny * overlap, nx, ny };
}

export function resolveCircleBunkerCollision(
  cx: number,
  cy: number,
  radius: number,
  bunker: BunkerDef,
  heightM?: number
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

  // Oriented local space for 'hut', 'rect', 'snake', 'crate', 'shield', 'tires', 'log', 'spool', 'concrete'
  const rot = bunker.rotation ?? 0;
  const cos = Math.cos(-rot);
  const sin = Math.sin(-rot);
  const dx = cx - bunker.x;
  const dy = cy - bunker.y;
  const localX = dx * cos - dy * sin;
  const localY = dx * sin + dy * cos;

  const hw = bunker.w * 0.5;
  const hh = bunker.h * 0.5;

  // Enterable enclosed hut/cabin: hollow interior with wide rear doorway (-X) & shoot-through windows on front (+X), left (-Y), right (+Y)
  if (bunker.kind === 'hut') {
    if (Math.abs(localX) > hw + radius || Math.abs(localY) > hh + radius) {
      return { hit: false, pushX: 0, pushY: 0, nx: 0, ny: 0 };
    }

    // Above eave height (pitched roof): full footprint blocks high shots
    if (heightM !== undefined && heightM >= HUT_EAVE_HEIGHT_M) {
      const roofRes = resolveCircleLocalBox(localX, localY, radius, {
        minX: -hw,
        maxX: hw,
        minY: -hh,
        maxY: hh,
      });
      if (!roofRes.hit) return { hit: false, pushX: 0, pushY: 0, nx: 0, ny: 0 };
      const invCos = Math.cos(rot);
      const invSin = Math.sin(rot);
      return {
        hit: true,
        pushX: roofRes.pushX * invCos - roofRes.pushY * invSin,
        pushY: roofRes.pushX * invSin + roofRes.pushY * invCos,
        nx: roofRes.nx * invCos - roofRes.ny * invSin,
        ny: roofRes.nx * invSin + roofRes.ny * invCos,
      };
    }

    const wt = Math.min(HUT_WALL_THICKNESS_2D, Math.min(hw, hh) * 0.35);
    const doorHalf = hh * HUT_DOOR_HALF_RATIO;
    const winHalfX = hw * HUT_WINDOW_HALF_RATIO;
    const winHalfY = hh * HUT_WINDOW_HALF_RATIO;
    const inWindowBand =
      heightM !== undefined && heightM >= HUT_WINDOW_SILL_M && heightM <= HUT_WINDOW_TOP_M;
    const inDoorBand = heightM === undefined || heightM <= HUT_DOOR_TOP_M;

    const walls: LocalBox[] = [];

    // 1. Rear wall (-X): wide enterable doorway centered on Y
    if (inDoorBand) {
      walls.push(
        { minX: -hw, maxX: -hw + wt, minY: -hh, maxY: -doorHalf },
        { minX: -hw, maxX: -hw + wt, minY: doorHalf, maxY: hh }
      );
    } else {
      walls.push({ minX: -hw, maxX: -hw + wt, minY: -hh, maxY: hh });
    }

    // 2. Front battle wall (+X): shoot-through window in [1.06m, 1.92m]
    if (inWindowBand) {
      walls.push(
        { minX: hw - wt, maxX: hw, minY: -hh, maxY: -winHalfY },
        { minX: hw - wt, maxX: hw, minY: winHalfY, maxY: hh }
      );
    } else {
      walls.push({ minX: hw - wt, maxX: hw, minY: -hh, maxY: hh });
    }

    // 3. Left/North side wall (-Y): shoot-through window in [1.06m, 1.92m]
    if (inWindowBand) {
      walls.push(
        { minX: -hw, maxX: -winHalfX, minY: -hh, maxY: -hh + wt },
        { minX: winHalfX, maxX: hw, minY: -hh, maxY: -hh + wt }
      );
    } else {
      walls.push({ minX: -hw, maxX: hw, minY: -hh, maxY: -hh + wt });
    }

    // 4. Right/South side wall (+Y): shoot-through window in [1.06m, 1.92m]
    if (inWindowBand) {
      walls.push(
        { minX: -hw, maxX: -winHalfX, minY: hh - wt, maxY: hh },
        { minX: winHalfX, maxX: hw, minY: hh - wt, maxY: hh }
      );
    } else {
      walls.push({ minX: -hw, maxX: hw, minY: hh - wt, maxY: hh });
    }

    let curX = localX;
    let curY = localY;
    let anyHit = false;
    let lastNx = 0;
    let lastNy = 0;
    for (let i = 0; i < walls.length; i++) {
      const r = resolveCircleLocalBox(curX, curY, radius, walls[i]);
      if (r.hit) {
        anyHit = true;
        curX += r.pushX;
        curY += r.pushY;
        lastNx = r.nx;
        lastNy = r.ny;
      }
    }

    if (!anyHit) {
      return { hit: false, pushX: 0, pushY: 0, nx: 0, ny: 0 };
    }

    const totalPushX = curX - localX;
    const totalPushY = curY - localY;
    const pushLen = Math.hypot(totalPushX, totalPushY);
    const lnx = pushLen > 1e-5 ? totalPushX / pushLen : lastNx;
    const lny = pushLen > 1e-5 ? totalPushY / pushLen : lastNy;

    const invCos = Math.cos(rot);
    const invSin = Math.sin(rot);
    return {
      hit: true,
      pushX: totalPushX * invCos - totalPushY * invSin,
      pushY: totalPushX * invSin + totalPushY * invCos,
      nx: lnx * invCos - lny * invSin,
      ny: lnx * invSin + lny * invCos,
    };
  }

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
  bunkers: BunkerDef[],
  heightM?: number
): BunkerDef | null {
  for (let i = 0; i < bunkers.length; i++) {
    const b = bunkers[i];
    const maxDim = Math.max(b.w, b.h) * 0.72 + radius;
    if (Math.abs(x - b.x) > maxDim || Math.abs(y - b.y) > maxDim) continue;
    const res = resolveCircleBunkerCollision(x, y, radius, b, heightM);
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
  const steps = Math.ceil(dist / 14);
  const stepX = dx / steps;
  const stepY = dy / steps;
  for (let s = 1; s < steps; s++) {
    const px = x1 + stepX * s;
    const py = y1 + stepY * s;
    // Check crouched/lower-body height (0.85m, below hut window sills)
    if (pointHitsAnyBunker(px, py, 3, bunkers, 0.85)) {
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
  const steps = Math.ceil(dist / 14);
  const stepX = dx / steps;
  const stepY = dy / steps;
  for (let s = 1; s < steps; s++) {
    const px = x1 + stepX * s;
    const py = y1 + stepY * s;
    // Standing eye/muzzle height (1.50m) passes cleanly through open hut windows!
    const hit = pointHitsAnyBunker(px, py, 3, bunkers, 1.5);
    // Standing operators can also see and shoot over waist-high cover (tire stacks, spools, barrels, low logs)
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
  claimedBunkerIds?: Set<string>;
  avoidBunkerId?: string | null;
  minEnemyDist?: number;
  flankLaneSign?: -1 | 0 | 1;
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
  const claimedIds = options?.claimedBunkerIds;
  const avoidId = options?.avoidBunkerId ?? null;
  // Natural CQB standoff distance (~5.8m) so bots can push midfield and flank across the full arena
  const minEnemyDist = options?.minEnemyDist ?? 145;
  const flankLaneSign = options?.flankLaneSign ?? 0;

  let bestScore = -Infinity;
  let bestX = botX;
  let bestY = botY;
  let bestId = bunkers[0]?.id ?? '';
  let bestTall = bunkers[0]?.tall ?? true;
  let bestKind: BunkerDef['kind'] = bunkers[0]?.kind ?? 'hut';

  for (const b of bunkers) {
    if (b.invisible) continue;
    // Never use thin trees as primary cover when solid bunkers exist
    const dx = b.x - threatX;
    const dy = b.y - threatY;
    const dist = Math.hypot(dx, dy) || 1;
    const nx = dx / dist;
    const ny = dy / dist;

    // Candidate cover positions: behind the bunker (away from threat), PLUS inside the cabin for enterable huts
    const standOff = Math.max(b.w, b.h) * 0.54 + 22;
    const candidates: Array<{ x: number; y: number; indoorBonus: number }> = [
      { x: b.x + nx * standOff, y: b.y + ny * standOff, indoorBonus: 0 },
    ];
    if (b.kind === 'hut') {
      candidates.push({ x: b.x, y: b.y, indoorBonus: 42 });
    }

    for (const cand of candidates) {
      const clamped = clampToField(cand.x, cand.y, 24);
      if (pointHitsAnyBunker(clamped.x, clamped.y, 17, bunkers)) continue;

      const distFromBot = Math.hypot(clamped.x - botX, clamped.y - botY);
      const xFrac = clamped.x / WORLD_WIDTH;
      // Free full-arena tactical positioning: aggressive bots push past midfield, support holds mid/flank angles
      const idealFrontX =
        team === 'blue' ? 0.32 + aggression * 0.42 : 0.68 - aggression * 0.42;
      const territoryScore =
        (1 - Math.abs(xFrac - idealFrontX) * 1.45) * (urgent ? 60 : 120);
      const crossedMidfieldPenalty = 0;

      // Coordinated Wing / Flank Lane Bonus: steers flankers along top (y < 0.36*H) or bottom (y > 0.64*H) corridors
      let flankBonus = 0;
      if (flankLaneSign !== 0 && !urgent) {
        const yNorm = (clamped.y / WORLD_HEIGHT - 0.5) * 2; // -1 (top) .. +1 (bottom)
        const aligned = yNorm * flankLaneSign; // positive when on assigned wing
        flankBonus = aligned > 0.22 ? 125 * aligned : -75;
      }

      const distToThreat = Math.hypot(clamped.x - threatX, clamped.y - threatY);
      const idealDist = urgent ? 360 : aggression > 0.6 ? 260 : 340;
      const distPenalty = Math.abs(distToThreat - idealDist) * (urgent ? 0.14 : 0.2);
      const tooClosePenalty =
        distToThreat < minEnemyDist ? (minEnemyDist - distToThreat) * 2.2 + 120 : 0;

      // Strongly verify that this cover actually breaks direct crouched line of sight from the shooter
      const blocksLos = !hasLineOfSight(clamped.x, clamped.y, threatX, threatY, bunkers);
      const losBonus = blocksLos ? (urgent ? 230 : 155) : -140;

      // Prioritize solid bunkers, huts, barricades & inflatables over trees
      const bunkerCoverBonus =
        b.kind === 'tree'
          ? urgent
            ? -180
            : -110
          : b.kind === 'hut'
            ? 96 + cand.indoorBonus
            : b.kind === 'church'
              ? 82
              : b.kind === 'tires'
                ? 92
                : b.kind === 'shield'
                  ? 78
                  : b.kind === 'spool' || b.kind === 'crate' || b.kind === 'concrete'
                    ? 68
                    : b.kind === 'barrel' || b.kind === 'log' || b.kind === 'rock'
                      ? 58
                      : b.tall
                        ? 44
                        : 26;

      // Strictly prevent multiple bots from claiming/stacking behind the same bunker
      const claimedPenalty = claimedIds?.has(b.id) ? 950 : 0;
      const relocatePenalty = avoidId && b.id === avoidId ? 280 : 0;

      // Strong personal-space separation (~5.4m = 135 2D units) so teammates never clump side-by-side
      let crowdPenalty = 0;
      if (occupied) {
        for (let i = 0; i < occupied.length; i++) {
          const od = Math.hypot(clamped.x - occupied[i].x, clamped.y - occupied[i].y);
          if (od < 135) {
            crowdPenalty += (135 - od) * 4.6;
          }
        }
      }

      const proximityWeight = urgent ? 1.15 : 0.58;

      const score =
        territoryScore +
        flankBonus -
        crossedMidfieldPenalty -
        tooClosePenalty -
        distFromBot * proximityWeight -
        distPenalty +
        losBonus +
        bunkerCoverBonus -
        claimedPenalty -
        relocatePenalty -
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
