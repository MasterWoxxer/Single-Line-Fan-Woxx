import React, { useRef, useState, useCallback, useEffect } from 'react';
import type { CSSProperties } from 'react';

export interface RatingMeta {
  questionId:   string | undefined;
  userId:       string | undefined;
  sessionId:    string | undefined;
  displayValue: number;
  timestamp:    string;
}

export interface FanSliderProps {
  question:      string;
  title?:        string;
  leftLabel:     string;
  rightLabel:    string;
  onRate?:       (value: number, meta: RatingMeta) => void;
  questionId?:   string;
  userId?:       string;
  sessionId?:    string;
  compact?:      boolean;
  showDivider?:  boolean;
}

const FAN_VB_W   = 480;
const FAN_VB_H   = 88;
const FAN_VB_H_COMPACT = 58;
const FAN_N      = 80;
const INNER_RATIO = 0.80;
const INNER_OFF   = (1 - INNER_RATIO) / 2;
const BOW         = 0.6;
const INNER_DISC_RATIO = 0.44;

const FAN_BASE  = '#2e86c1';
const FAN_HOT   = '#1a5276';
const BUBBLE_CLR = '#1a5276';

const disp = (v: number) => Math.round(v);

function lerpColor(c1: string, c2: string, t: number): string {
  const p = (c: string) => [
    parseInt(c.slice(1, 3), 16),
    parseInt(c.slice(3, 5), 16),
    parseInt(c.slice(5, 7), 16),
  ];
  const [r1, g1, b1] = p(c1);
  const [r2, g2, b2] = p(c2);
  return `rgb(${Math.round(r1 + (r2 - r1) * t)},${Math.round(g1 + (g2 - g1) * t)},${Math.round(b1 + (b2 - b1) * t)})`;
}

function fanLines(
  w: number, h: number,
  activeRatio: number,
  onPick: (r: number) => void,
): React.ReactElement[] {
  return Array.from({ length: FAN_N + 1 }, (_, i) => {
    const ratio  = i / FAN_N;
    const outerX = ratio * w;
    const innerX = (INNER_OFF + ratio * INNER_RATIO) * w;
    const bowDepth = BOW * ratio * (1 - ratio) * h;
    const innerY = h - bowDepth;
    const dist   = activeRatio >= 0 ? Math.abs(ratio - activeRatio) : 1;
    const hl     = Math.max(0, 1 - dist * FAN_N * 0.35);
    let stroke = hl > 0.05 ? lerpColor(FAN_BASE, FAN_HOT, hl) : FAN_BASE;
    let sw     = i % 5 === 0 ? 1.8 : 1.2;
    let op     = 0.25 + ratio * 0.55;

    if (i === 0) { stroke = '#ef4444'; sw = 2.8; op = 1; }
    else if (i === FAN_N) { stroke = '#22c55e'; sw = 2.8; op = 1; }

    return (
      <line
        key={i}
        x1={innerX} y1={innerY}
        x2={outerX} y2={0}
        stroke={stroke} strokeWidth={sw} strokeOpacity={op}
        strokeLinecap="round"
        style={{ cursor: 'crosshair' }}
        onMouseDown={(e) => { e.preventDefault(); onPick(ratio); }}
      />
    );
  });
}

function innerEdgePath(w: number, h: number): string {
  const points = [];
  for (let i = 0; i <= FAN_N; i++) {
    const ratio = i / FAN_N;
    const x = (INNER_OFF + ratio * INNER_RATIO) * w;
    const bowDepth = BOW * ratio * (1 - ratio) * h;
    const y = h - bowDepth;
    points.push(`${x},${y}`);
  }
  return `M ${points.join(' L ')}`;
}

function BubbleDefs({ gradId, filterId }: { gradId: string; filterId: string }) {
  return (
    <defs>
      <radialGradient id={gradId} cx="38%" cy="32%" r="65%">
        <stop offset="0%" stopColor="white" stopOpacity={0.95} />
        <stop offset="35%" stopColor="white" stopOpacity={0.60} />
        <stop offset="65%" stopColor="#a8d4f0" stopOpacity={0.25} />
        <stop offset="100%" stopColor="#2e86c1" stopOpacity={0.05} />
      </radialGradient>
      <filter id={filterId}>
        <feGaussianBlur stdDeviation="2.5" />
      </filter>
    </defs>
  );
}

function Bubble({
  cx, cy, r, gradId, filterId, value,
}: {
  cx: number; cy: number; r: number;
  gradId: string; filterId: string; value: number;
}) {
  return (
    <g>
      <circle cx={cx} cy={cy} r={r + 7} fill={BUBBLE_CLR} fillOpacity={0.08} filter={`url(#${filterId})`} />
      <circle cx={cx} cy={cy} r={r} fill={`url(#${gradId})`} stroke={BUBBLE_CLR} strokeWidth={1} strokeOpacity={0.28} />
      <circle cx={cx} cy={cy} r={r * INNER_DISC_RATIO} fill="white" fillOpacity={0.97} />
      <text x={cx} y={cy + 5} textAnchor="middle" fill="#1a3a52" fontSize={14} fontWeight="bold"
        style={{ userSelect: 'none', pointerEvents: 'none' }}>
        {disp(value)}%
      </text>
    </g>
  );
}

function useDrag(
  svgRef: React.RefObject<SVGSVGElement | null>,
  onValue: (v: number) => void,
) {
  const dragging = useRef(false);

  const getPos = useCallback((clientX: number) => {
    if (!svgRef.current) return 0.5;
    const rect = svgRef.current.getBoundingClientRect();
    return Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
  }, [svgRef]);

  const emit = useCallback((clientX: number) => {
    onValue(Math.round(getPos(clientX) * 100));
  }, [getPos, onValue]);

  const onDown = useCallback((e: React.MouseEvent | React.TouchEvent) => {
    dragging.current = true;
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    emit(clientX);
  }, [emit]);

  const onMove = useCallback((e: MouseEvent | TouchEvent) => {
    if (!dragging.current) return;
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    emit(clientX);
  }, [emit]);

  const onUp = useCallback(() => { dragging.current = false; }, []);

  useEffect(() => {
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    window.addEventListener('touchmove', onMove, { passive: true });
    window.addEventListener('touchend', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
      window.removeEventListener('touchmove', onMove);
      window.removeEventListener('touchend', onUp);
    };
  }, [onMove, onUp]);

  return { onDown };
}

const FanSlider: React.FC<FanSliderProps> = ({
  question,
  title,
  leftLabel,
  rightLabel,
  onRate,
  questionId,
  userId,
  sessionId,
  compact = false,
  showDivider = false,
}) => {
  const [value, setValue] = useState<number>(-1);
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < 600);
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);

  const fanH = compact ? FAN_VB_H_COMPACT : FAN_VB_H;
  const bubbleR = compact ? FAN_VB_H / 2 - 5 : fanH / 2 - 5;
  const svgRef = useRef<SVGSVGElement>(null);

  const handleValue = useCallback((v: number) => {
    setValue(v);
    onRate?.(v, {
      questionId,
      userId,
      sessionId,
      displayValue: disp(v),
      timestamp: new Date().toISOString(),
    });
  }, [onRate, questionId, userId, sessionId]);

  const { onDown } = useDrag(svgRef, handleValue);

  const activeRatio = value >= 0 ? value / 100 : -1;
  const markerX = activeRatio >= 0 ? (INNER_OFF + activeRatio * INNER_RATIO) * FAN_VB_W : -1;
  const markerLineY = activeRatio >= 0 ? fanH - (BOW * activeRatio * (1 - activeRatio) * fanH) : -1;
  const markerY = markerLineY >= 0 ? markerLineY - (bubbleR * INNER_DISC_RATIO) : -1;

  const svgElement = (
    <svg
      ref={svgRef}
      viewBox={`0 0 ${FAN_VB_W} ${fanH}`}
      width="100%"
      preserveAspectRatio="xMidYMid meet"
      overflow="visible"
      style={{ display: 'block', touchAction: 'none', cursor: 'crosshair' }}
      onMouseDown={onDown}
      onTouchStart={onDown}
    >
      <BubbleDefs gradId={`fs-grad-${questionId}`} filterId={`fs-blur-${questionId}`} />
      {fanLines(FAN_VB_W, fanH, activeRatio, (r) => handleValue(Math.round(r * 100)))}
      <path
        d={innerEdgePath(FAN_VB_W, fanH)}
        stroke="#000000"
        strokeWidth={2.5}
        fill="none"
        strokeOpacity={0.6}
        strokeLinecap="round"
      />
      {markerX >= 0 && (
        <>
          <line x1={markerX} y1={0} x2={markerX} y2={fanH}
            stroke={BUBBLE_CLR} strokeWidth={1} strokeOpacity={0.22} />
          <Bubble cx={markerX} cy={markerY} r={bubbleR}
            gradId={`fs-grad-${questionId}`} filterId={`fs-blur-${questionId}`} value={value} />
        </>
      )}
    </svg>
  );

  const containerStyle: CSSProperties = {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: 0,
    fontFamily: 'system-ui, -apple-system, sans-serif',
    userSelect: 'none',
    width: '100%',
    overflow: 'visible',
  };

  const labelBase: CSSProperties = {
    fontWeight: 600,
    color: '#374151',
    lineHeight: 1.1,
    textTransform: 'uppercase',
  };

  const titleStyle: CSSProperties = {
    fontSize: compact ? 10 : 20,
    fontWeight: 700,
    color: '#0f172a',
    letterSpacing: '-0.5px',
    marginTop: compact ? 0 : -6,
    marginBottom: 0,
    lineHeight: 1,
    textAlign: 'center',
  };

  const dividerStyle: CSSProperties = {
    width: '100%',
    height: 1,
    background: '#d1d5db',
    marginTop: compact ? 0 : 4,
    marginBottom: 0,
    opacity: 0.45,
  };

  return (
    <div style={containerStyle}>
      {isMobile ? (
        <>
          <div style={{
            display: 'flex',
            justifyContent: 'space-between',
            width: '100%',
            marginBottom: 1,
            padding: 0,
            overflow: 'visible',
          }}>
            <div style={{ ...labelBase, fontSize: 11, textAlign: 'left', letterSpacing: '-0.3px' }}>{leftLabel}</div>
            <div style={{ ...labelBase, fontSize: 11, textAlign: 'right', letterSpacing: '-0.3px' }}>{rightLabel}</div>
          </div>
          {svgElement}
        </>
      ) : (
        <div style={{
          display: 'grid',
          gridTemplateColumns: '18% 1fr 18%',
          width: '100%',
          alignItems: 'start',
        }}>
          <div style={{
            ...labelBase,
            fontSize: 16,
            textAlign: 'right',
            paddingRight: 10,
            paddingTop: 2,
          }}>
            {leftLabel}
          </div>
          <div style={{ minWidth: 0 }}>
            {svgElement}
          </div>
          <div style={{
            ...labelBase,
            fontSize: 16,
            textAlign: 'left',
            paddingLeft: 10,
            paddingTop: 2,
          }}>
            {rightLabel}
          </div>
        </div>
      )}

      {title && <div style={titleStyle}>{title}</div>}
      {showDivider && <div style={dividerStyle} />}
    </div>
  );
};

export default FanSlider;
