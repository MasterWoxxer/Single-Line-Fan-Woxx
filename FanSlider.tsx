/**
 * FanSlider — Single Upward-Facing Fan Likert Widget
 * ====================================================
 *
 * WHAT IS THIS
 * ------------
 * A self-contained, zero-dependency likert-scale widget built on the same
 * fan-slider interaction as WoxxBox. A single fan faces upward: the wide
 * outer edge is at the bottom, the narrower inner edge is at the top. The
 * glass bubble marker slides left–right along the inner edge.
 *
 * Drop this file into any React project (including Replit). No external
 * packages required — pure React + SVG + inline styles.
 * Mouse, touch, and pointer events are all supported.
 *
 *
 * FAN GEOMETRY
 * ------------
 * Outer edge (bottom): spans 100% of the SVG width.
 * Inner edge (top):    spans INNER_RATIO (80%) of the width, centred
 *                       (10% margin at each end = INNER_OFF).
 *
 * The bubble is anchored to the inner edge (10%–90% band) so it is never
 * clipped at the extremes.
 *
 *
 * RECORDED vs DISPLAYED VALUES
 * -----------------------------
 * Recorded  : linear integer 0–100. 0 = left extreme, 100 = right extreme.
 *             Passed as-is to onRate and stored in your DB.
 *
 * Displayed : disp(v) = 50 + |v − 50|  — centre reads "50" (neutral), both
 *             outer extremes read "100". Shown inside the bubble only.
 *
 *
 * DATA CONTRACT
 * -------------
 * onRate fires every time the user sets a value (live, on drag/click), plus
 * once more when the submit button is pressed. The second argument provides
 * the optional metadata you pass in as props.
 *
 * Drizzle / PostgreSQL schema (copy-paste ready):
 *
 *   export const fanRatings = pgTable('fan_ratings', {
 *     id:         serial('id').primaryKey(),
 *     questionId: text('question_id').notNull(),
 *     userId:     text('user_id'),
 *     sessionId:  text('session_id'),
 *     value:      integer('value').notNull(),         // 0–100
 *     createdAt:  timestamp('created_at').defaultNow(),
 *   });
 *
 *
 * CHANGELOG
 * ---------
 * 2026-03-12  Initial build, extracted from WoxxBox horizontal fan geometry.
 *             Single file, zero deps, Replit-ready.
 *
 *
 * MINIMAL USAGE EXAMPLE
 * ---------------------
 *   import FanSlider from './FanSlider';
 *
 *   <FanSlider
 *     question="How much do you need this feature?"
 *     leftLabel="I don't need this"
 *     rightLabel="A must have"
 *     questionId="q_wifi_need"
 *     userId={currentUser?.id}
 *     sessionId={sessionId}
 *     onRate={(value, meta) => {
 *       // value: 0–100 integer (recorded)
 *       // meta: { questionId, userId, sessionId, displayValue, timestamp }
 *       await db.insert(fanRatings).values({ ...meta, value });
 *     }}
 *   />
 */

import React, { useRef, useState, useCallback, useEffect } from 'react';
import type { CSSProperties } from 'react';


// ─── Exported types ────────────────────────────────────────────────────────

/** Metadata attached to every onRate call. All fields match your DB columns. */
export interface RatingMeta {
  questionId:   string | undefined;
  userId:       string | undefined;
  sessionId:    string | undefined;
  /** The symmetric display value shown in the bubble: 50 at centre, 100 at extremes. */
  displayValue: number;
  timestamp:    string; // ISO 8601
}

export interface FanSliderProps {
  /** The question or prompt shown above the fan. */
  question:      string;
  /** Label for the left extreme (recorded value = 0). */
  leftLabel:     string;
  /** Label for the right extreme (recorded value = 100). */
  rightLabel:    string;
  /**
   * Fired on every value change (live drag) and once more when the user
   * submits via the ✓ button.
   * value: 0–100 integer (the recorded value stored in your DB).
   */
  onRate?:       (value: number, meta: RatingMeta) => void;
  /** Stored verbatim in meta.questionId — use your DB row identifier. */
  questionId?:   string;
  /** Stored verbatim in meta.userId. */
  userId?:       string;
  /** Stored verbatim in meta.sessionId. */
  sessionId?:    string;
  /**
   * Total widget width in pixels. The fan SVG fills the space between the
   * two labels. Default: 480.
   */
  width?:        number;
}


// ─── Layout constants ──────────────────────────────────────────────────────

const FAN_H      = 88;    // fan SVG height (depth from outer to inner edge), px
const FAN_N      = 80;    // number of fan lines
const INNER_RATIO = 0.80; // inner edge spans 80% of the fan width, centred
const INNER_OFF   = (1 - INNER_RATIO) / 2; // = 0.10
const LABEL_W    = 110;   // left/right label column width, px
const BUBBLE_R   = FAN_H / 2 - 5; // glass bubble radius, px


// ─── Colours ───────────────────────────────────────────────────────────────

const FAN_BASE  = '#2e86c1';
const FAN_HOT   = '#1a5276';
const BUBBLE_CLR = '#1a5276';


// ─── Helpers ───────────────────────────────────────────────────────────────

/** Display formula: centre = 50, both extremes = 100. */
const disp = (v: number) => Math.round(50 + Math.abs(v - 50));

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


// ─── Fan line generator ────────────────────────────────────────────────────

/**
 * Returns SVG <line> elements for an upward-facing fan.
 *
 * Outer edge (bottom, y = h): spans 100% of width.
 * Inner edge (top,    y = 0): spans INNER_RATIO of width, offset by INNER_OFF.
 *
 * activeRatio is in [0, 1] (–1 when unset). Lines near the active position
 * are highlighted via lerpColor.
 */
function fanLines(
  w: number, h: number,
  activeRatio: number,
  onPick: (r: number) => void,
): React.ReactElement[] {
  return Array.from({ length: FAN_N + 1 }, (_, i) => {
    const ratio  = i / FAN_N;
    const outerX = ratio * w;
    const innerX = (INNER_OFF + ratio * INNER_RATIO) * w;
    const dist   = activeRatio >= 0 ? Math.abs(ratio - activeRatio) : 1;
    const hl     = Math.max(0, 1 - dist * FAN_N * 0.35);
    const stroke = hl > 0.05 ? lerpColor(FAN_BASE, FAN_HOT, hl) : FAN_BASE;
    const sw     = i % 5 === 0 ? 1.8 : 1.2;
    const op     = 0.25 + ratio * 0.55;
    return (
      <line key={i}
        x1={outerX} y1={h} x2={innerX} y2={0}
        stroke={stroke} strokeWidth={sw} strokeOpacity={op} strokeLinecap="round"
        style={{ cursor: 'crosshair' }}
        onMouseDown={(e) => { e.preventDefault(); onPick(ratio); }}
      />
    );
  });
}


// ─── Bubble ────────────────────────────────────────────────────────────────

function BubbleDefs({ gradId, filterId }: { gradId: string; filterId: string }) {
  return (
    <defs>
      <radialGradient id={gradId} cx="38%" cy="32%" r="65%">
        <stop offset="0%"   stopColor="white"   stopOpacity={0.95} />
        <stop offset="35%"  stopColor="white"   stopOpacity={0.60} />
        <stop offset="65%"  stopColor="#a8d4f0" stopOpacity={0.25} />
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
      <circle cx={cx} cy={cy} r={r + 7}
        fill={BUBBLE_CLR} fillOpacity={0.08}
        filter={`url(#${filterId})`} />
      <circle cx={cx} cy={cy} r={r}
        fill={`url(#${gradId})`}
        stroke={BUBBLE_CLR} strokeWidth={1} strokeOpacity={0.28} />
      <circle cx={cx} cy={cy} r={r * 0.44}
        fill="white" fillOpacity={0.97} />
      <text x={cx} y={cy + 5} textAnchor="middle"
        fill="#1a3a52" fontSize={14} fontWeight="bold"
        style={{ userSelect: 'none', pointerEvents: 'none' }}>
        {disp(value)}%
      </text>
    </g>
  );
}


// ─── useDrag ───────────────────────────────────────────────────────────────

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
    window.addEventListener('mouseup',   onUp);
    window.addEventListener('touchmove', onMove, { passive: true });
    window.addEventListener('touchend',  onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup',   onUp);
      window.removeEventListener('touchmove', onMove);
      window.removeEventListener('touchend',  onUp);
    };
  }, [onMove, onUp]);

  return { onDown };
}


// ─── FanSlider ─────────────────────────────────────────────────────────────

/**
 * Single upward-facing fan likert widget.
 *
 * Zero external dependencies. Drop into any React project.
 * Works on Replit with no additional setup.
 */
const FanSlider: React.FC<FanSliderProps> = ({
  question,
  leftLabel,
  rightLabel,
  onRate,
  questionId,
  userId,
  sessionId,
  width = 480,
}) => {
  const [value, setValue] = useState<number>(-1);
  const [submitted, setSubmitted] = useState(false);

  const fanW = width - LABEL_W * 2; // SVG width = total width minus both label columns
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

  const handleSubmit = useCallback(() => {
    if (value < 0) return;
    setSubmitted(true);
    onRate?.(value, {
      questionId,
      userId,
      sessionId,
      displayValue: disp(value),
      timestamp: new Date().toISOString(),
    });
  }, [value, onRate, questionId, userId, sessionId]);

  // Map recorded value [0–100] to position ratio [0–1] along the fan width.
  const activeRatio = value >= 0 ? value / 100 : -1;
  // Anchor bubble to inner edge (10%–90% band).
  const markerX = activeRatio >= 0 ? (INNER_OFF + activeRatio * INNER_RATIO) * fanW : -1;

  const containerStyle: CSSProperties = {
    display:       'inline-flex',
    flexDirection: 'column',
    alignItems:    'center',
    gap:           12,
    fontFamily:    'system-ui, -apple-system, sans-serif',
    userSelect:    'none',
  };

  const questionStyle: CSSProperties = {
    fontSize:   17,
    fontWeight: 600,
    color:      '#1e293b',
    textAlign:  'center',
    maxWidth:   width,
    lineHeight: 1.35,
  };

  const rowStyle: CSSProperties = {
    display:    'flex',
    alignItems: 'center',
    gap:        0,
  };

  const labelBase: CSSProperties = {
    width:      LABEL_W,
    fontSize:   13,
    fontWeight: 600,
    color:      '#374151',
    lineHeight: 1.3,
    flexShrink: 0,
  };

  const submitStyle: CSSProperties = {
    marginTop:       4,
    padding:         '8px 28px',
    background:      value >= 0 ? BUBBLE_CLR : '#cbd5e1',
    color:           'white',
    border:          'none',
    borderRadius:    24,
    fontSize:        15,
    fontWeight:      700,
    cursor:          value >= 0 ? 'pointer' : 'default',
    transition:      'background 0.2s',
    letterSpacing:   '0.5px',
    opacity:         submitted ? 0.5 : 1,
  };

  return (
    <div style={containerStyle}>

      {/* Question */}
      <div style={questionStyle}>{question}</div>

      {/* Fan row */}
      <div style={rowStyle}>

        {/* Left label */}
        <div style={{ ...labelBase, textAlign: 'right', paddingRight: 10 }}>
          {leftLabel}
        </div>

        {/* Fan SVG */}
        <div
          style={{ width: fanW, height: FAN_H, cursor: 'crosshair', overflow: 'visible', flexShrink: 0 }}
          onMouseDown={onDown}
          onTouchStart={onDown}
        >
          <svg
            ref={svgRef}
            width={fanW}
            height={FAN_H}
            overflow="visible"
            style={{ display: 'block', touchAction: 'none', overflow: 'visible' }}
          >
            <BubbleDefs gradId="fs-grad" filterId="fs-blur" />
            {fanLines(fanW, FAN_H, activeRatio, (r) => handleValue(Math.round(r * 100)))}

            {markerX >= 0 && (
              <>
                {/* Vertical crosshair line through bubble */}
                <line
                  x1={markerX} y1={0} x2={markerX} y2={FAN_H}
                  stroke={BUBBLE_CLR} strokeWidth={1} strokeOpacity={0.22}
                />
                <Bubble
                  cx={markerX} cy={FAN_H / 2}
                  r={BUBBLE_R}
                  gradId="fs-grad" filterId="fs-blur"
                  value={value}
                />
              </>
            )}
          </svg>
        </div>

        {/* Right label */}
        <div style={{ ...labelBase, textAlign: 'left', paddingLeft: 10 }}>
          {rightLabel}
        </div>

      </div>

      {/* Neutral hint — only before any interaction */}
      {value < 0 && (
        <div style={{ fontSize: 12, color: '#94a3b8', marginTop: -4 }}>
          drag or tap to rate
        </div>
      )}

      {/* Submit */}
      {!submitted ? (
        <button
          style={submitStyle}
          onClick={handleSubmit}
          disabled={value < 0}
        >
          Submit
        </button>
      ) : (
        <div style={{ fontSize: 14, color: '#16a34a', fontWeight: 600 }}>
          ✓ Recorded
        </div>
      )}

    </div>
  );
};

export default FanSlider;
export { FanSlider };
