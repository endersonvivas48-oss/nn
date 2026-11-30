import React, { useEffect, useRef } from 'react';
import { gameAudio, isAndroidDevice } from './utils';
import { CachedImage } from './CachedImage';
import { MAIN_CDN as MAIN_CDN_BASE, MAIN_RAW as MAIN_RAW_BASE } from './assetSources';

export const SHARED_EXIT_ICON_CANDIDATES = [
  `${MAIN_CDN_BASE}/icono_salir.webp`,
  `${MAIN_RAW_BASE}/icono_salir.webp`,
];

export interface UseEscapeLayerOptions {
  enabled?: boolean;
  capture?: boolean;
  priority?: number;
  onEscape: (e: KeyboardEvent) => void;
}

interface RegisteredEscapeLayer {
  id: number;
  order: number;
  priority: number;
  enabledRef: React.MutableRefObject<boolean>;
  onEscapeRef: React.MutableRefObject<(e: KeyboardEvent) => void>;
}

let nextEscapeLayerSeq = 0;
const escapeCaptureStack: RegisteredEscapeLayer[] = [];
const escapeBubbleStack: RegisteredEscapeLayer[] = [];
let isCaptureListenerAttached = false;
let isBubbleListenerAttached = false;

function dispatchEscapeStack(stack: RegisteredEscapeLayer[], e: KeyboardEvent): void {
  if (e.key !== 'Escape' || stack.length === 0) return;

  const snapshot = [...stack].sort((a, b) => a.priority - b.priority || a.order - b.order);

  let propagationStopped = false;
  const origStopPropagation = e.stopPropagation;
  const origStopImmediatePropagation = e.stopImmediatePropagation;
  let patchedMethods = false;

  try {
    e.stopPropagation = function patchedStopPropagation() {
      propagationStopped = true;
      return origStopPropagation.call(e);
    };
    e.stopImmediatePropagation = function patchedStopImmediatePropagation() {
      propagationStopped = true;
      return origStopImmediatePropagation.call(e);
    };
    patchedMethods = true;
  } catch (_) {
    patchedMethods = false;
  }

  try {
    for (let i = snapshot.length - 1; i >= 0; i--) {
      const layer = snapshot[i];
      if (!layer.enabledRef.current) continue;
      layer.onEscapeRef.current(e);
      if (propagationStopped || e.cancelBubble) {
        break;
      }
    }
  } finally {
    if (patchedMethods) {
      try {
        delete (e as unknown as { stopPropagation?: unknown }).stopPropagation;
        delete (e as unknown as { stopImmediatePropagation?: unknown }).stopImmediatePropagation;
      } catch (_) {}
    }
  }
}

const handleGlobalEscapeCapture = (e: KeyboardEvent) => {
  dispatchEscapeStack(escapeCaptureStack, e);
};

const handleGlobalEscapeBubble = (e: KeyboardEvent) => {
  dispatchEscapeStack(escapeBubbleStack, e);
};

function syncEscapeWindowListeners(): void {
  if (typeof window === 'undefined') return;

  if (escapeCaptureStack.length > 0 && !isCaptureListenerAttached) {
    window.addEventListener('keydown', handleGlobalEscapeCapture, true);
    isCaptureListenerAttached = true;
  } else if (escapeCaptureStack.length === 0 && isCaptureListenerAttached) {
    window.removeEventListener('keydown', handleGlobalEscapeCapture, true);
    isCaptureListenerAttached = false;
  }

  if (escapeBubbleStack.length > 0 && !isBubbleListenerAttached) {
    window.addEventListener('keydown', handleGlobalEscapeBubble, false);
    isBubbleListenerAttached = true;
  } else if (escapeBubbleStack.length === 0 && isBubbleListenerAttached) {
    window.removeEventListener('keydown', handleGlobalEscapeBubble, false);
    isBubbleListenerAttached = false;
  }
}

export function useEscapeLayer({
  enabled = true,
  capture = false,
  priority = 0,
  onEscape,
}: UseEscapeLayerOptions): void {
  const enabledRef = useRef(enabled);
  enabledRef.current = enabled;
  const onEscapeRef = useRef(onEscape);
  onEscapeRef.current = onEscape;

  const pendingOrderRef = useRef<number | null>(null);
  if (enabled) {
    if (pendingOrderRef.current === null) {
      pendingOrderRef.current = ++nextEscapeLayerSeq;
    }
  } else {
    pendingOrderRef.current = null;
  }

  useEffect(() => {
    if (!enabled) return;

    const stack = capture ? escapeCaptureStack : escapeBubbleStack;
    const id = ++nextEscapeLayerSeq;
    const order = pendingOrderRef.current ?? id;
    const entry: RegisteredEscapeLayer = {
      id,
      order,
      priority,
      enabledRef,
      onEscapeRef,
    };

    stack.push(entry);
    syncEscapeWindowListeners();

    return () => {
      const idx = stack.findIndex((item) => item.id === id);
      if (idx !== -1) {
        stack.splice(idx, 1);
      }
      syncEscapeWindowListeners();
    };
  }, [enabled, capture, priority]);
}

export interface VolverButtonProps {
  onClick: () => void;
  label?: string;
  ariaLabel?: string;
  glowRgba?: string;
  insetGlowRgba?: string;
  hoverTextClass?: string;
  cacheKey?: string;
  candidateUrls?: string[];
  className?: string;
}

export const VolverButton: React.FC<VolverButtonProps> = ({
  onClick,
  label = 'VOLVER',
  ariaLabel = 'Volver',
  glowRgba = 'rgba(56, 189, 248, 0.35)',
  insetGlowRgba = 'rgba(34, 211, 238, 0.18)',
  hoverTextClass = 'group-hover:text-cyan-300',
  cacheKey = 'icono_salir_main',
  candidateUrls = SHARED_EXIT_ICON_CANDIDATES,
  className = '',
}) => {
  const blurMd = isAndroidDevice() ? '' : 'backdrop-blur-md';

  return (
    <button
      type="button"
      onClick={() => {
        gameAudio.playCrispClick();
        onClick();
      }}
      className={`flex flex-col items-center justify-center p-1.5 sm:p-2 px-3 rounded-xl border border-cyan-400/45 hover:border-cyan-300/80 outline-none focus:outline-none transition-all duration-300 transform active:scale-95 cursor-pointer group relative ${blurMd} shrink-0 ${className}`}
      style={{
        backgroundColor: 'rgba(4, 11, 26, 0.88)',
        boxShadow: `0 0 26px ${glowRgba}, inset 0 0 14px ${insetGlowRgba}`,
      }}
      aria-label={ariaLabel}
    >
      <CachedImage
        cacheKey={cacheKey}
        candidateUrls={candidateUrls}
        alt={label}
        loading="eager"
        fallbackPlaceholder={<></>}
        className="w-7 h-7 sm:w-8 sm:h-8 object-contain filter brightness-115 contrast-110 pointer-events-none group-hover:scale-110 transition-transform"
        style={{ mixBlendMode: 'screen' }}
      />
      <span
        className={`font-serif font-bold tracking-widest text-cyan-100/90 ${hoverTextClass} transition-colors text-[9px] sm:text-[10px] mt-0.5`}
      >
        {label}
      </span>
    </button>
  );
};

export interface MenuHeaderProps {
  eyebrow: string;
  eyebrowColorClass?: string;
  eyebrowColor?: string;
  eyebrowExtra?: React.ReactNode;
  title: string;
  titleColor?: string;
  titleExtra?: React.ReactNode;
  boxed?: boolean;
  boxBorderClass?: string;
  maxWidthClass?: string;
  alignItemsClass?: string;
  extraClassName?: string;
  rightActions?: React.ReactNode;
  onBack?: () => void;
  backButtonProps?: Omit<VolverButtonProps, 'onClick'>;
  stopPropagation?: boolean;
}

export const MenuHeader: React.FC<MenuHeaderProps> = ({
  eyebrow,
  eyebrowColorClass = 'text-cyan-400',
  eyebrowColor,
  eyebrowExtra,
  title,
  titleColor = '#ffffff',
  titleExtra,
  boxed = true,
  boxBorderClass = 'border-cyan-400/45',
  maxWidthClass = 'max-w-5xl',
  alignItemsClass = 'items-center',
  extraClassName = '',
  rightActions,
  onBack,
  backButtonProps,
  stopPropagation = false,
}) => {
  const blurMd = isAndroidDevice() ? '' : 'backdrop-blur-md';

  return (
    <div
      className={`relative z-10 w-full ${maxWidthClass} flex ${alignItemsClass} justify-between pt-1 pointer-events-auto gap-2 ${extraClassName}`}
      onClick={stopPropagation ? (e) => e.stopPropagation() : undefined}
    >
      <div
        className={
          boxed
            ? `flex flex-col text-left min-w-0 px-3.5 py-2 rounded-2xl bg-[#040b1a]/90 border ${boxBorderClass} shadow-[0_0_28px_rgba(2,6,23,0.85),0_0_16px_rgba(6,182,212,0.16)] ${blurMd}`
            : `flex flex-col text-left min-w-0 px-3.5 py-1.5 rounded-xl bg-[#040b1a]/80 border border-cyan-400/35 shadow-lg ${blurMd}`
        }
      >
        {eyebrowExtra ? (
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`text-[10px] font-mono font-bold tracking-[0.2em] uppercase drop-shadow ${eyebrowColorClass}`}
              style={eyebrowColor ? { color: eyebrowColor } : undefined}
            >
              {eyebrow}
            </span>
            {eyebrowExtra}
          </div>
        ) : (
          <span
            className={`text-[10px] font-mono font-bold tracking-[0.2em] uppercase drop-shadow ${eyebrowColorClass}`}
            style={eyebrowColor ? { color: eyebrowColor } : undefined}
          >
            {eyebrow}
          </span>
        )}
        <div className={`flex flex-wrap items-center gap-2 ${eyebrowExtra ? 'mt-0.5' : ''}`}>
          <h2
            className="text-base sm:text-2xl font-black font-serif tracking-wider drop-shadow-[0_2px_12px_rgba(0,0,0,1)] uppercase transition-colors leading-tight break-words"
            style={{ color: titleColor }}
          >
            {title}
          </h2>
          {titleExtra}
        </div>
      </div>

      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        {rightActions}
        {onBack && <VolverButton onClick={onBack} {...backButtonProps} />}
      </div>
    </div>
  );
};

export interface MenuScreenShellProps {
  positioning?: 'absolute' | 'fixed';
  zIndexClass?: string;
  background: React.ReactNode;
  vignetteClassName?: string;
  onBackdropClick?: () => void;
  children: React.ReactNode;
}

export const MenuScreenShell: React.FC<MenuScreenShellProps> = ({
  positioning = 'absolute',
  zIndexClass = 'z-20',
  background,
  vignetteClassName = 'from-transparent via-[#020617]/35 to-[#020617]/88',
  onBackdropClick,
  children,
}) => {
  return (
    <div
      className={`${positioning} inset-0 overflow-hidden select-none bg-[#020617] ${zIndexClass} flex flex-col items-center justify-between p-3 sm:p-6 animate-fadeIn`}
      onClick={onBackdropClick}
    >
      <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden bg-[#020617]">
        {background}
        <div className="absolute inset-0 bg-gradient-to-tr from-[#020617]/82 via-blue-950/42 to-cyan-900/18 pointer-events-none" />
        <div
          className={`absolute inset-0 bg-radial-vignette ${vignetteClassName} pointer-events-none`}
        />
      </div>
      {children}
    </div>
  );
};

export interface MenuFooterInfoPanelProps {
  description: string;
  badge: string;
  color: string;
  borderClass?: string;
  onEnter: () => void;
}

export const MenuFooterInfoPanel: React.FC<MenuFooterInfoPanelProps> = ({
  description,
  badge,
  color,
  borderClass = 'border-cyan-400/45 hover:border-cyan-300/80',
  onEnter,
}) => {
  const blurMd = isAndroidDevice() ? '' : 'backdrop-blur-md';

  return (
    <div
      className="relative z-10 w-full max-w-4xl flex items-center justify-center pb-3 pointer-events-auto"
      onClick={(e) => e.stopPropagation()}
    >
      <button
        type="button"
        onClick={onEnter}
        className={`w-full max-w-xl px-5 sm:px-6 py-3 rounded-2xl bg-[#040b1a]/92 border ${borderClass} ${blurMd} text-center shadow-[0_0_40px_rgba(2,6,23,0.9),0_0_20px_rgba(6,182,212,0.18)] animate-fadeIn transition transform active:scale-[0.99] cursor-pointer relative overflow-hidden`}
      >
        <div
          className="absolute inset-0 pointer-events-none opacity-60"
          style={{
            background: `radial-gradient(circle at 50% 0%, ${color}20 0%, transparent 68%)`,
          }}
        />
        <span className="relative z-10 text-xs sm:text-sm font-sans font-semibold text-slate-100 block leading-snug break-words">
          {description}
        </span>
        <span
          className="relative z-10 inline-flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 mt-2 px-3 sm:px-4 py-1 rounded-xl text-[10px] sm:text-[10.5px] font-mono font-bold uppercase tracking-wider border shadow-sm max-w-full text-center"
          style={{
            color: '#ffffff',
            borderColor: `${color}85`,
            background: `linear-gradient(90deg, rgba(37, 99, 235, 0.72), ${color}55)`,
          }}
        >
          <span>{badge}</span>
          <span>• ENTRAR ▸</span>
        </span>
      </button>
    </div>
  );
};

export interface MenuIconRailItem {
  id: string | number;
  title: string;
  color: string;
  cacheKey: string;
  candidateUrls: string[];
  locked?: boolean;
  badgeText?: string;
  ariaLabel?: string;
}

export interface MenuIconRailProps {
  items: MenuIconRailItem[];
  activeId: string | number;
  isCompact: boolean;
  variant?: 'luminous' | 'cover' | 'menu';
  showActiveRing?: boolean;
  blendScreen?: boolean;
  imageClassName?: string;
  compactWrapClassName?: string;
  desktopSizeStyle?: { width: string; height: string };
  compactSizeClassName?: string;
  desktopSizeClassName?: string;
  gapClassName?: string;
  sideContent?: React.ReactNode;
  wrapperClassName?: string;
  onSelect: (id: string | number, e: React.MouseEvent<HTMLButtonElement>) => void;
  onHoverSelect?: (id: string | number) => void;
}

export const MenuIconRail: React.FC<MenuIconRailProps> = ({
  items,
  activeId,
  isCompact,
  variant = 'luminous',
  showActiveRing = false,
  blendScreen,
  imageClassName,
  compactWrapClassName = 'max-w-[290px] sm:max-w-sm',
  desktopSizeStyle,
  compactSizeClassName = 'w-12 h-12 sm:w-14 sm:h-14',
  desktopSizeClassName = 'w-12 h-12 sm:w-14 sm:h-14 md:w-15 md:h-15',
  gapClassName = 'gap-3 sm:gap-4',
  sideContent,
  wrapperClassName = '',
  onSelect,
  onHoverSelect,
}) => {
  const isAndroid = isAndroidDevice();
  const blurMd = isAndroid ? '' : 'backdrop-blur-md';
  const isLuminous = variant === 'luminous';
  const isCover = variant === 'cover';
  const useScreenBlend = blendScreen ?? !isCover;

  return (
    <div
      className={`relative z-10 w-full max-w-5xl flex-1 min-h-0 flex ${
        sideContent && isCompact ? 'flex-col sm:flex-row items-start sm:items-center' : 'flex-row items-center'
      } justify-start pointer-events-auto px-2 sm:px-6 my-auto gap-4 ${
        isLuminous ? 'overflow-visible' : ''
      } ${wrapperClassName}`}
      onClick={(e) => e.stopPropagation()}
    >
      <div
        className={`${
          isCompact
            ? `flex flex-row flex-wrap items-center justify-start gap-3 sm:gap-3.5 ${compactWrapClassName} max-h-full overflow-y-auto touch-pan-y py-3 px-2`
            : isLuminous
            ? `flex flex-col items-center justify-center ${gapClassName} shrink-0 px-4 sm:px-6 py-4 overflow-visible`
            : `flex flex-col items-center justify-start ${gapClassName} shrink-0 max-h-full overflow-y-auto touch-pan-y py-3 px-4 -mx-2`
        } [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden`}
      >
        {items.map((item) => {
          const isSelected = activeId === item.id;
          const isLocked = Boolean(item.locked);
          const ringClass = showActiveRing ? ' ring-2 ring-cyan-300/80' : '';

          const scaleClass = isLocked
            ? `opacity-45 grayscale cursor-not-allowed ${isSelected ? 'scale-105 z-20' : 'scale-95'}`
            : isCover
            ? `active:scale-95 cursor-pointer ${
                isSelected
                  ? isCompact
                    ? `scale-110 z-30${ringClass}`
                    : `scale-110 sm:scale-120 z-30 translate-x-1 sm:translate-x-2${ringClass}`
                  : 'scale-95 opacity-85 hover:opacity-100 hover:scale-100'
              }`
            : `active:scale-95 cursor-pointer ${
                isSelected
                  ? isCompact
                    ? 'scale-110 z-30'
                    : isLuminous
                    ? 'scale-115 sm:scale-125 z-30 translate-x-1 sm:translate-x-2'
                    : 'scale-120 sm:scale-125 z-30 translate-x-2'
                  : 'scale-95 sm:scale-100 opacity-90 hover:opacity-100 hover:scale-105'
              }`;

          return (
            <button
              key={item.id}
              type="button"
              onClick={(e) => onSelect(item.id, e)}
              onPointerEnter={
                onHoverSelect && !isLocked
                  ? (e) => {
                      if (e.pointerType === 'mouse' && activeId !== item.id) {
                        onHoverSelect(item.id);
                      }
                    }
                  : undefined
              }
              aria-disabled={isLocked || undefined}
              aria-label={item.ariaLabel || item.title}
              className={`${
                isCompact ? compactSizeClassName : desktopSizeStyle ? '' : desktopSizeClassName
              } shrink-0 rounded-2xl border outline-none focus:outline-none flex items-center justify-center ${
                isLuminous ? 'p-1.5 sm:p-2' : ''
              } transition-all duration-300 transform relative ${blurMd} ${
                isLuminous ? 'overflow-visible' : 'overflow-hidden'
              } ${scaleClass}`}
              style={{
                width: !isCompact && desktopSizeStyle ? desktopSizeStyle.width : undefined,
                height: !isCompact && desktopSizeStyle ? desktopSizeStyle.height : undefined,
                borderColor: isLocked
                  ? 'rgba(71, 85, 105, 0.5)'
                  : isSelected
                  ? item.color
                  : 'rgba(56, 189, 248, 0.28)',
                backgroundColor: isLocked
                  ? 'rgba(15, 23, 42, 0.78)'
                  : isSelected
                  ? 'rgba(8, 25, 58, 0.9)'
                  : 'rgba(4, 11, 26, 0.82)',
                boxShadow: isLocked
                  ? '0 0 10px rgba(244, 63, 94, 0.2), inset 0 0 8px rgba(15, 23, 42, 0.9)'
                  : isSelected
                  ? `0 0 28px ${item.color}95, inset 0 0 16px ${item.color}42`
                  : `0 0 16px rgba(2, 6, 23, 0.75), 0 0 12px ${item.color}26`,
              }}
            >
              {isLuminous && (
                <div
                  className="absolute inset-0 rounded-2xl overflow-hidden pointer-events-none transition-opacity duration-300"
                  style={{
                    background: `radial-gradient(circle at center, ${item.color}55 0%, transparent 78%)`,
                    opacity: isSelected ? 1 : 0.55,
                  }}
                />
              )}

              <CachedImage
                cacheKey={item.cacheKey}
                candidateUrls={item.candidateUrls}
                alt={item.title}
                loading="eager"
                fallbackPlaceholder={<></>}
                className={
                  imageClassName
                    ? `${imageClassName} ${isSelected ? 'scale-105' : 'scale-100'}`
                    : isCover
                    ? `w-full h-full object-cover filter brightness-105 contrast-110 pointer-events-none select-none transition-transform duration-300 ${
                        isSelected ? 'scale-110' : 'scale-100'
                      } ${isLocked ? 'grayscale opacity-40' : ''}`
                    : variant === 'menu'
                    ? 'w-full h-full object-contain p-2 filter brightness-110 contrast-110 pointer-events-none select-none transition-transform duration-300'
                    : 'w-full h-full object-contain filter brightness-110 contrast-110 pointer-events-none select-none transition-transform duration-300 relative z-10'
                }
                style={useScreenBlend ? { mixBlendMode: 'screen' } : undefined}
              />

              {item.badgeText && !isLocked && (
                <div className="absolute top-1 right-1 bg-cyan-400 text-slate-950 font-black text-[8px] px-1.5 rounded-full shadow z-20">
                  {item.badgeText}
                </div>
              )}

              {isLocked && (
                <div
                  className={
                    variant === 'menu'
                      ? 'absolute top-1 right-1 px-1 py-0.5 rounded-md bg-slate-950/90 border border-rose-500/60 text-[10px] leading-none shadow z-30 pointer-events-none'
                      : 'absolute inset-0 bg-[#020617]/65 flex items-center justify-center pointer-events-none z-20'
                  }
                  aria-hidden="true"
                >
                  <span className={variant === 'menu' ? '' : 'text-xl sm:text-2xl drop-shadow'}>🔒</span>
                </div>
              )}

              {isSelected && !isLocked && (
                <div
                  className="absolute -bottom-1 w-2 h-2 rounded-full shadow-[0_0_12px_currentColor] z-20 animate-pulse"
                  style={{ backgroundColor: item.color, color: item.color }}
                />
              )}
            </button>
          );
        })}
      </div>
      {sideContent}
    </div>
  );
};

export interface MenuSectionOverlayProps {
  isOpen: boolean;
  zIndexClass?: string;
  hidden?: boolean;
  backdropTone?: 'standard' | 'subtle';
  onClose: () => void;
  header: React.ReactNode;
  contentClassName?: string;
  children: React.ReactNode;
}

export const MenuSectionOverlay: React.FC<MenuSectionOverlayProps> = ({
  isOpen,
  zIndexClass = 'z-50',
  hidden = false,
  backdropTone = 'standard',
  onClose,
  header,
  contentClassName = 'my-auto',
  children,
}) => {
  if (!isOpen) return null;

  const isAndroid = isAndroidDevice();
  const blurSoft = isAndroid ? '' : backdropTone === 'subtle' ? 'backdrop-blur-[2px]' : 'backdrop-blur-[4px]';
  const bgClass = isAndroid
    ? backdropTone === 'subtle'
      ? 'bg-[#020617]/84'
      : 'bg-[#020617]/90'
    : backdropTone === 'subtle'
    ? `bg-[#020617]/74 ${blurSoft}`
    : `bg-[#020617]/82 ${blurSoft}`;

  return (
    <div
      className={`fixed inset-0 ${zIndexClass} overflow-hidden touch-auto select-none ${bgClass} flex flex-col items-center justify-between p-3 sm:p-6 animate-fadeIn ${
        hidden ? 'invisible pointer-events-none' : ''
      }`}
      onClick={onClose}
    >
      {header}
      <div
        className={`relative z-10 w-full max-w-5xl flex-1 min-h-0 flex flex-col justify-start pointer-events-auto overflow-y-auto touch-pan-y px-1 sm:px-3 py-2 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden ${contentClassName}`}
        onClick={(e) => e.stopPropagation()}
      >
        {children}
      </div>
    </div>
  );
};
