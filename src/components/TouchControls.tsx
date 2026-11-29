import React, { useEffect, useRef, useState } from 'react';
import { ArrowDown, Crosshair, RotateCw, Target, Wind, Zap } from 'lucide-react';

interface TouchControlsProps {
  isPhotoStage?: boolean;
  ammo: number;
  maxAmmo: number;
  reloadProgress: number;
  slideReady: number;
  playerAlive: boolean;
  isAiming: boolean;
  isCrouching: boolean;
  autoFire: boolean;
  onMoveJoystick: (dx: number, dy: number) => void;
  onLookDelta: (dx: number, dy: number) => void;
  onTouchFire: (firing: boolean) => void;
  onStageTapAim?: (clientX: number, clientY: number, active: boolean) => void;
  onToggleAds: () => void;
  onToggleCrouch: () => void;
  onToggleAutoFire: () => void;
  onReload: () => void;
  onSlide: () => void;
}

interface StickState {
  x: number;
  y: number;
  active: boolean;
  floating: boolean;
  originX: number;
  originY: number;
}

const MAX_KNOB_PX = 38;
const STICK_RADIUS_PX = 46;

export const TouchControls: React.FC<TouchControlsProps> = React.memo(({
  isPhotoStage = false,
  ammo,
  maxAmmo,
  reloadProgress,
  slideReady,
  playerAlive,
  isAiming,
  isCrouching,
  autoFire,
  onMoveJoystick,
  onLookDelta,
  onTouchFire,
  onStageTapAim,
  onToggleAds,
  onToggleCrouch,
  onToggleAutoFire,
  onReload,
  onSlide,
}) => {
  const fixedStickRef = useRef<HTMLDivElement | null>(null);
  const fireBtnRef = useRef<HTMLButtonElement | null>(null);

  // Store latest callbacks in refs so native window touch listeners never go stale
  const cbRef = useRef({
    isPhotoStage,
    onMoveJoystick,
    onLookDelta,
    onTouchFire,
    onStageTapAim,
    onToggleAds,
    onToggleCrouch,
    onReload,
    onSlide,
  });
  cbRef.current = {
    isPhotoStage,
    onMoveJoystick,
    onLookDelta,
    onTouchFire,
    onStageTapAim,
    onToggleAds,
    onToggleCrouch,
    onReload,
    onSlide,
  };

  // Independent multi-touch tracking IDs (allows simultaneous Move + Aim + Fire!)
  const moveTouchId = useRef<number | null>(null);
  const moveOrigin = useRef<{ x: number; y: number; floating: boolean }>({
    x: 0,
    y: 0,
    floating: false,
  });

  const lookTouchId = useRef<number | null>(null);
  const lookStartPos = useRef<{ x: number; y: number; moved: boolean }>({ x: 0, y: 0, moved: false });
  const lastLookPos = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  const stageTapTouchId = useRef<number | null>(null);

  const fireTouchId = useRef<number | null>(null);
  const lastFirePos = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  // Mouse/Pen fallback pointer tracking for the visible joystick & fire button
  const mouseMovePointerId = useRef<number | null>(null);
  const mouseFirePointerId = useRef<number | null>(null);
  const lastNativeTouchMs = useRef<number>(0);

  const [stick, setStick] = useState<StickState>({
    x: 0,
    y: 0,
    active: false,
    floating: false,
    originX: 0,
    originY: 0,
  });
  const [firingActive, setFiringActive] = useState(false);

  const computeFromOrigin = (ox: number, oy: number, clientX: number, clientY: number) => {
    let dx = (clientX - ox) / STICK_RADIUS_PX;
    let dy = (clientY - oy) / STICK_RADIUS_PX;
    const mag = Math.hypot(dx, dy);
    if (mag > 1) {
      dx /= mag;
      dy /= mag;
    }
    return { dx, dy };
  };

  // Dedicated direct native touch listeners on the HAREKET joystick (z-index 9999, highest priority!)
  useEffect(() => {
    const el = fixedStickRef.current;
    if (!el) return;

    const onStickTouchStart = (e: TouchEvent) => {
      lastNativeTouchMs.current = performance.now();
      if (e.cancelable) e.preventDefault();
      e.stopPropagation();

      if (moveTouchId.current !== null) return;
      const t = e.changedTouches[0];
      if (!t) return;

      const rect = el.getBoundingClientRect();
      const ox = rect.left + rect.width * 0.5;
      const oy = rect.top + rect.height * 0.5;
      moveTouchId.current = t.identifier;
      moveOrigin.current = { x: ox, y: oy, floating: false };
      const { dx, dy } = computeFromOrigin(ox, oy, t.clientX, t.clientY);
      setStick({ x: dx, y: dy, active: true, floating: false, originX: ox, originY: oy });
      cbRef.current.onMoveJoystick(dx, dy);
    };

    const onStickTouchMove = (e: TouchEvent) => {
      if (moveTouchId.current === null) return;
      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];
        if (t.identifier === moveTouchId.current) {
          if (e.cancelable) e.preventDefault();
          e.stopPropagation();
          const { x: ox, y: oy } = moveOrigin.current;
          const { dx, dy } = computeFromOrigin(ox, oy, t.clientX, t.clientY);
          setStick({ x: dx, y: dy, active: true, floating: false, originX: ox, originY: oy });
          cbRef.current.onMoveJoystick(dx, dy);
          return;
        }
      }
    };

    const onStickTouchEnd = (e: TouchEvent) => {
      if (moveTouchId.current === null) return;
      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];
        if (t.identifier === moveTouchId.current) {
          if (e.cancelable) e.preventDefault();
          e.stopPropagation();
          moveTouchId.current = null;
          setStick({ x: 0, y: 0, active: false, floating: false, originX: 0, originY: 0 });
          cbRef.current.onMoveJoystick(0, 0);
          return;
        }
      }
    };

    el.addEventListener('touchstart', onStickTouchStart, { passive: false });
    el.addEventListener('touchmove', onStickTouchMove, { passive: false });
    el.addEventListener('touchend', onStickTouchEnd, { passive: false });
    el.addEventListener('touchcancel', onStickTouchEnd, { passive: false });

    return () => {
      el.removeEventListener('touchstart', onStickTouchStart);
      el.removeEventListener('touchmove', onStickTouchMove);
      el.removeEventListener('touchend', onStickTouchEnd);
      el.removeEventListener('touchcancel', onStickTouchEnd);
    };
  }, []);

  // Native non-passive Multi-Touch Engine (100% reliable on Android, iOS Safari, WebView APK & touch laptops!)
  useEffect(() => {
    const isInteractiveHudElement = (target: EventTarget | null): boolean => {
      if (!(target instanceof HTMLElement)) return false;
      return Boolean(target.closest('button, input, a, [data-hud-control="true"]'));
    };

    const handleTouchStart = (e: TouchEvent) => {
      lastNativeTouchMs.current = performance.now();

      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];
        const target = t.target as HTMLElement | null;

        // 1. Check if touch started on the Fire button (hold to fire + drag thumb to aim!)
        if (fireBtnRef.current && target && fireBtnRef.current.contains(target)) {
          e.preventDefault();
          if (fireTouchId.current === null) {
            fireTouchId.current = t.identifier;
            lastFirePos.current = { x: t.clientX, y: t.clientY };
            setFiringActive(true);
            cbRef.current.onTouchFire(true);
          }
          continue;
        }

        // 2. Skip other HUD buttons (Pause, Mute, Nişan, Doldur, Eğil, Kay) — they handle their own taps
        if (isInteractiveHudElement(target)) {
          continue;
        }

        // 3. Skip top scoreboard bar area
        if (t.clientY < 62) {
          continue;
        }

        const fixedEl = fixedStickRef.current;
        let touchedFixedStick = false;
        let fixedCx = 84;
        let fixedCy = window.innerHeight - 84;
        if (fixedEl) {
          const rect = fixedEl.getBoundingClientRect();
          fixedCx = rect.left + rect.width * 0.5;
          fixedCy = rect.top + rect.height * 0.5;
          const distToFixed = Math.hypot(t.clientX - fixedCx, t.clientY - fixedCy);
          if (
            (target && fixedEl.contains(target)) ||
            distToFixed <= Math.max(rect.width * 0.85, 72)
          ) {
            touchedFixedStick = true;
          }
        }

        // 4. 360-degree Movement Joystick:
        //    - On Akdamar 2.5D stage: touching the HAREKET joystick (or generous margin around it) drives 360° movement;
        //      touching any other empty spot aims & fires!
        //    - On 3D FPS arenas: left 46% acts as floating thumbstick, right 54% aims & quick-taps shoot!
        if (touchedFixedStick || (!cbRef.current.isPhotoStage && t.clientX < window.innerWidth * 0.46)) {
          if (moveTouchId.current === null) {
            if (e.cancelable) e.preventDefault();
            moveTouchId.current = t.identifier;
            if (touchedFixedStick) {
              moveOrigin.current = { x: fixedCx, y: fixedCy, floating: false };
              const { dx, dy } = computeFromOrigin(fixedCx, fixedCy, t.clientX, t.clientY);
              setStick({ x: dx, y: dy, active: true, floating: false, originX: fixedCx, originY: fixedCy });
              cbRef.current.onMoveJoystick(dx, dy);
            } else {
              moveOrigin.current = { x: t.clientX, y: t.clientY, floating: true };
              setStick({ x: 0, y: 0, active: true, floating: true, originX: t.clientX, originY: t.clientY });
              cbRef.current.onMoveJoystick(0, 0);
            }
          }
          continue;
        }

        // 5. Empty screen touch on Akdamar photo-stage -> Direct Aim & Continuous Fire at touched point!
        if (cbRef.current.isPhotoStage) {
          if (stageTapTouchId.current === null) {
            e.preventDefault();
            stageTapTouchId.current = t.identifier;
            cbRef.current.onStageTapAim?.(t.clientX, t.clientY, true);
          }
          continue;
        }

        // 6. Right 54% of screen on 3D FPS arenas -> Smooth 360° Look + Tap-to-Aim-and-Shoot!
        if (lookTouchId.current === null) {
          e.preventDefault();
          lookTouchId.current = t.identifier;
          lookStartPos.current = { x: t.clientX, y: t.clientY, moved: false };
          lastLookPos.current = { x: t.clientX, y: t.clientY };
        }
      }
    };

    const handleTouchMove = (e: TouchEvent) => {
      lastNativeTouchMs.current = performance.now();
      let handled = false;

      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];

        if (moveTouchId.current === t.identifier) {
          handled = true;
          const { x: ox, y: oy, floating } = moveOrigin.current;
          const { dx, dy } = computeFromOrigin(ox, oy, t.clientX, t.clientY);
          setStick({ x: dx, y: dy, active: true, floating, originX: ox, originY: oy });
          cbRef.current.onMoveJoystick(dx, dy);
        } else if (stageTapTouchId.current === t.identifier) {
          handled = true;
          cbRef.current.onStageTapAim?.(t.clientX, t.clientY, true);
        } else if (lookTouchId.current === t.identifier) {
          handled = true;
          const dx = t.clientX - lastLookPos.current.x;
          const dy = t.clientY - lastLookPos.current.y;
          lastLookPos.current = { x: t.clientX, y: t.clientY };
          if (Math.hypot(t.clientX - lookStartPos.current.x, t.clientY - lookStartPos.current.y) > 10) {
            lookStartPos.current.moved = true;
          }
          if (Math.abs(dx) > 0.1 || Math.abs(dy) > 0.1) {
            cbRef.current.onLookDelta(dx, dy);
          }
        } else if (fireTouchId.current === t.identifier) {
          handled = true;
          const dx = t.clientX - lastFirePos.current.x;
          const dy = t.clientY - lastFirePos.current.y;
          lastFirePos.current = { x: t.clientX, y: t.clientY };
          if (Math.abs(dx) > 0.15 || Math.abs(dy) > 0.15) {
            cbRef.current.onLookDelta(dx, dy);
          }
        }
      }

      if (handled && e.cancelable) {
        e.preventDefault();
      }
    };

    const handleTouchEndOrCancel = (e: TouchEvent) => {
      lastNativeTouchMs.current = performance.now();

      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];

        if (moveTouchId.current === t.identifier) {
          moveTouchId.current = null;
          setStick({ x: 0, y: 0, active: false, floating: false, originX: 0, originY: 0 });
          cbRef.current.onMoveJoystick(0, 0);
        } else if (stageTapTouchId.current === t.identifier) {
          stageTapTouchId.current = null;
          cbRef.current.onStageTapAim?.(t.clientX, t.clientY, false);
        } else if (lookTouchId.current === t.identifier) {
          // Quick tap on empty screen in 3D FPS mode aims toward tapped point & fires a shot!
          if (!lookStartPos.current.moved) {
            cbRef.current.onStageTapAim?.(t.clientX, t.clientY, true);
          }
          lookTouchId.current = null;
        } else if (fireTouchId.current === t.identifier) {
          fireTouchId.current = null;
          setFiringActive(false);
          cbRef.current.onTouchFire(false);
        }
      }
    };

    // Window-level mouse/pen drag tracking for visible joystick & fire button
    const handleWindowPointerMove = (e: PointerEvent) => {
      if (mouseMovePointerId.current === e.pointerId) {
        const { x: ox, y: oy } = moveOrigin.current;
        const { dx, dy } = computeFromOrigin(ox, oy, e.clientX, e.clientY);
        setStick({ x: dx, y: dy, active: true, floating: false, originX: ox, originY: oy });
        cbRef.current.onMoveJoystick(dx, dy);
      } else if (mouseFirePointerId.current === e.pointerId) {
        const dx = e.clientX - lastFirePos.current.x;
        const dy = e.clientY - lastFirePos.current.y;
        lastFirePos.current = { x: e.clientX, y: e.clientY };
        if (Math.abs(dx) > 0.2 || Math.abs(dy) > 0.2) {
          cbRef.current.onLookDelta(dx, dy);
        }
      }
    };

    const handleWindowPointerUp = (e: PointerEvent) => {
      if (mouseMovePointerId.current === e.pointerId) {
        mouseMovePointerId.current = null;
        setStick({ x: 0, y: 0, active: false, floating: false, originX: 0, originY: 0 });
        cbRef.current.onMoveJoystick(0, 0);
      }
      if (mouseFirePointerId.current === e.pointerId) {
        mouseFirePointerId.current = null;
        setFiringActive(false);
        cbRef.current.onTouchFire(false);
      }
    };

    const handleWindowBlur = () => {
      moveTouchId.current = null;
      mouseMovePointerId.current = null;
      fireTouchId.current = null;
      mouseFirePointerId.current = null;
      stageTapTouchId.current = null;
      lookTouchId.current = null;
      setStick({ x: 0, y: 0, active: false, floating: false, originX: 0, originY: 0 });
      setFiringActive(false);
      cbRef.current.onMoveJoystick(0, 0);
      cbRef.current.onTouchFire(false);
    };

    window.addEventListener('touchstart', handleTouchStart, { passive: false });
    window.addEventListener('touchmove', handleTouchMove, { passive: false });
    window.addEventListener('touchend', handleTouchEndOrCancel, { passive: false });
    window.addEventListener('touchcancel', handleTouchEndOrCancel, { passive: false });
    window.addEventListener('pointermove', handleWindowPointerMove);
    window.addEventListener('pointerup', handleWindowPointerUp);
    window.addEventListener('pointercancel', handleWindowPointerUp);
    window.addEventListener('blur', handleWindowBlur);

    return () => {
      window.removeEventListener('touchstart', handleTouchStart);
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('touchend', handleTouchEndOrCancel);
      window.removeEventListener('touchcancel', handleTouchEndOrCancel);
      window.removeEventListener('pointermove', handleWindowPointerMove);
      window.removeEventListener('pointerup', handleWindowPointerUp);
      window.removeEventListener('pointercancel', handleWindowPointerUp);
      window.removeEventListener('blur', handleWindowBlur);
      cbRef.current.onMoveJoystick(0, 0);
      cbRef.current.onTouchFire(false);
    };
  }, []);

  // Mouse / Stylus pointer tracking on the visible fixed joystick circle (touch handled natively above!)
  const handleJoystickPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch') return;
    e.stopPropagation();
    e.preventDefault();
    if (mouseMovePointerId.current !== null || moveTouchId.current !== null) return;

    const rect = e.currentTarget.getBoundingClientRect();
    const ox = rect.left + rect.width * 0.5;
    const oy = rect.top + rect.height * 0.5;
    mouseMovePointerId.current = e.pointerId;
    moveOrigin.current = { x: ox, y: oy, floating: false };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Window pointermove/pointerup still tracks seamlessly
    }
    const { dx, dy } = computeFromOrigin(ox, oy, e.clientX, e.clientY);
    setStick({ x: dx, y: dy, active: true, floating: false, originX: ox, originY: oy });
    onMoveJoystick(dx, dy);
  };

  const handleJoystickPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch' || mouseMovePointerId.current !== e.pointerId) return;
    e.stopPropagation();
    const { x: ox, y: oy } = moveOrigin.current;
    const { dx, dy } = computeFromOrigin(ox, oy, e.clientX, e.clientY);
    setStick({ x: dx, y: dy, active: true, floating: false, originX: ox, originY: oy });
    onMoveJoystick(dx, dy);
  };

  const handleJoystickPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (mouseMovePointerId.current !== e.pointerId) return;
    e.stopPropagation();
    mouseMovePointerId.current = null;
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // ignore
    }
    setStick({ x: 0, y: 0, active: false, floating: false, originX: 0, originY: 0 });
    onMoveJoystick(0, 0);
  };

  // Mouse / Stylus fallback on the Fire button (touch handled natively above!)
  const handleFirePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.pointerType === 'touch') return;
    e.stopPropagation();
    e.preventDefault();
    if (mouseFirePointerId.current !== null || fireTouchId.current !== null) return;

    mouseFirePointerId.current = e.pointerId;
    lastFirePos.current = { x: e.clientX, y: e.clientY };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Window pointermove/pointerup handles release cleanly
    }
    setFiringActive(true);
    onTouchFire(true);
  };

  // Safe action button tap handler (works cleanly on both Touch and Mouse without double-firing)
  const makeTapHandler = (action: () => void) => ({
    onTouchStart: (e: React.TouchEvent<HTMLButtonElement>) => {
      lastNativeTouchMs.current = performance.now();
      e.stopPropagation();
      if (e.cancelable) e.preventDefault();
      action();
    },
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      if (e.pointerType === 'touch' || performance.now() - lastNativeTouchMs.current < 450) {
        return;
      }
      e.stopPropagation();
      e.preventDefault();
      action();
    },
  });

  const isReloading = reloadProgress > 0;
  const canReload = playerAlive && !isReloading && ammo < maxAmmo;
  const isSlideReady = playerAlive && slideReady >= 0.99;

  return (
    <>
      {/* Floating Dynamic Thumbstick Ring (appears right under left thumb when touching anywhere on left half!) */}
      {stick.active && stick.floating && (
        <div
          className="pointer-events-none fixed z-20 flex h-[112px] w-[112px] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-sky-400/80 bg-sky-950/35"
          style={{ left: `${stick.originX}px`, top: `${stick.originY}px` }}
        >
          <div className="absolute inset-3 rounded-full border border-white/15" />
          <div
            className="h-11 w-11 rounded-full border-2 border-sky-300 bg-sky-500/85"
            style={{
              transform: `translate3d(${stick.x * MAX_KNOB_PX}px, ${stick.y * MAX_KNOB_PX}px, 0)`,
            }}
          />
        </div>
      )}

      {/* Ergonomic Bottom Left & Right Touch Controls (z-index: 9999 so no UI layer can ever block it!) */}
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-[9999] flex items-end justify-between px-3 pb-3 sm:px-5 sm:pb-4">
        {/* Left Thumb Zone: Virtual Movement Joystick (bottom-left) + Tactical Slide */}
        <div className="pointer-events-auto relative z-[9999] flex items-end gap-2.5 sm:gap-3">
          <div
            ref={fixedStickRef}
            onPointerDown={handleJoystickPointerDown}
            onPointerMove={handleJoystickPointerMove}
            onPointerUp={handleJoystickPointerUp}
            onPointerCancel={handleJoystickPointerUp}
            onLostPointerCapture={handleJoystickPointerUp}
            role="application"
            aria-label="Hareket yön çubuğu"
            className={`relative z-[9999] flex h-[120px] w-[120px] sm:h-[128px] sm:w-[128px] cursor-grab active:cursor-grabbing items-center justify-center rounded-full border-2 transition-opacity touch-none select-none ${
              stick.active && stick.floating
                ? 'opacity-25 border-white/15 bg-[#0A130E]/30'
                : stick.active
                  ? 'border-sky-400 bg-sky-950/55'
                  : 'border-white/35 bg-[#0A130E]/65'
            }`}
          >
            <div className="pointer-events-none absolute inset-3 rounded-full border border-white/14" />
            <span className="pointer-events-none absolute top-2 text-[9px] font-semibold tracking-wider text-white/60">
              HAREKET
            </span>
            <div
              className={`pointer-events-none h-12 w-12 rounded-full border-2 transition-colors ${
                stick.active && !stick.floating
                  ? 'border-sky-300 bg-sky-500/90'
                  : 'border-white/45 bg-white/25'
              }`}
              style={{
                transform:
                  stick.active && !stick.floating
                    ? `translate3d(${stick.x * MAX_KNOB_PX}px, ${stick.y * MAX_KNOB_PX}px, 0)`
                    : 'translate3d(0px, 0px, 0)',
              }}
            />
          </div>

          {/* Tactical Slide */}
          <button
            type="button"
            data-hud-control="true"
            {...makeTapHandler(onSlide)}
            aria-label="Hızlı kayma"
            className={`flex h-12 w-12 flex-col items-center justify-center rounded-full border-2 transition-transform active:scale-95 touch-none cursor-pointer ${
              isSlideReady
                ? 'border-emerald-400/75 bg-[#0A130E]/82 text-emerald-300'
                : 'border-white/15 bg-[#0A130E]/55 text-slate-400'
            }`}
          >
            <Wind className="h-4 w-4" />
            <span className="text-[9px] font-bold leading-none mt-0.5">KAY</span>
          </button>
        </div>

        {/* Right Thumb Zone: ADS + Reload + Cover (SİPER / EĞİL) + Large Hold-to-Fire (ATEŞ) Button */}
        <div className="pointer-events-auto flex items-end gap-2 sm:gap-3">
          <div className="flex flex-col gap-2">
            {/* Aim Down Sights (Nişan Al) */}
            <button
              type="button"
              data-hud-control="true"
              {...makeTapHandler(onToggleAds)}
              aria-label={isPhotoStage ? 'Oyuncu değiştir' : 'Nişan al'}
              className={`flex h-12 w-12 sm:h-13 sm:w-13 flex-col items-center justify-center rounded-full border-2 transition-transform active:scale-95 touch-none cursor-pointer ${
                isAiming
                  ? 'border-red-400 bg-red-950/85 text-red-200'
                  : 'border-white/25 bg-[#0A130E]/82 text-slate-100'
              }`}
            >
              <Crosshair className="h-4 w-4 sm:h-5 sm:w-5" />
              <span className="text-[9px] font-bold leading-none mt-0.5">
                {isPhotoStage ? 'DEĞİŞ' : 'NİŞAN'}
              </span>
            </button>

            {/* Reload Button */}
            <button
              type="button"
              data-hud-control="true"
              {...makeTapHandler(onReload)}
              aria-label="Mermi doldur"
              className={`flex h-12 w-12 sm:h-13 sm:w-13 flex-col items-center justify-center rounded-full border-2 transition-transform active:scale-95 touch-none cursor-pointer ${
                isReloading
                  ? 'border-amber-400 bg-amber-950/80 text-amber-300'
                  : canReload
                    ? 'border-sky-400/80 bg-[#0A130E]/85 text-sky-300'
                    : 'border-white/15 bg-[#0A130E]/55 text-slate-400'
              }`}
            >
              <RotateCw className={`h-4 w-4 sm:h-5 sm:w-5 ${isReloading ? 'animate-spin' : ''}`} />
              <span className="text-[9px] font-bold leading-none mt-0.5">
                {isReloading ? 'DOLUYOR' : 'DOLDUR'}
              </span>
            </button>
          </div>

          {/* Auto-Fire Toggle + Cover / Crouch Button (SİPER) right beside Fire on bottom-right */}
          <div className="flex flex-col items-center gap-2">
            <button
              type="button"
              data-hud-control="true"
              {...makeTapHandler(onToggleAutoFire)}
              aria-label={autoFire ? 'Otomatik ateşi kapat' : 'Otomatik ateşi aç'}
              className={`flex h-11 w-11 sm:h-12 sm:w-12 flex-col items-center justify-center rounded-full border-2 transition-transform active:scale-95 touch-none cursor-pointer ${
                autoFire
                  ? 'border-emerald-400 bg-emerald-950/88 text-emerald-300'
                  : 'border-white/20 bg-[#0A130E]/78 text-slate-400'
              }`}
            >
              <Zap className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              <span className="text-[8px] font-extrabold tracking-wide leading-none mt-0.5">
                {autoFire ? 'OTO' : 'MANUEL'}
              </span>
            </button>

            <button
              type="button"
              data-hud-control="true"
              {...makeTapHandler(onToggleCrouch)}
              aria-label="Siper al"
              className={`flex h-[68px] w-[68px] sm:h-[74px] sm:w-[74px] flex-col items-center justify-center rounded-full border-2 transition-transform active:scale-95 touch-none cursor-pointer ${
                isCrouching
                  ? 'border-sky-400 bg-sky-950/88 text-sky-200'
                  : 'border-white/30 bg-[#0A130E]/80 text-slate-100'
              }`}
            >
              <ArrowDown className="h-5 w-5" />
              <span className="text-[10px] font-extrabold tracking-wide leading-none mt-1">
                SİPER
              </span>
            </button>
          </div>

          {/* Large Ergonomic Fire Button (hold to shoot, drag thumb to keep aiming!) */}
          <button
            ref={fireBtnRef}
            type="button"
            data-hud-control="true"
            onPointerDown={handleFirePointerDown}
            aria-label="Ateş et"
            className={`flex h-[88px] w-[88px] sm:h-[94px] sm:w-[94px] flex-col items-center justify-center rounded-full border-2 transition-transform touch-none cursor-pointer ${
              firingActive
                ? 'scale-95 border-red-300 bg-red-600/85 text-white'
                : 'border-red-400/75 bg-red-950/68 text-red-100'
            }`}
          >
            <Target className="h-7 w-7" />
            <span className="text-[11px] font-extrabold tracking-wider mt-1">ATEŞ</span>
          </button>
        </div>
      </div>
    </>
  );
});
