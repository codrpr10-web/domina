(function () {
  const px = (cx, r, a) => cx + r * Math.cos(a);
  const py = (cy, r, a) => cy + r * Math.sin(a);
  const NOIR_OR_PALETTE = ['#0d0d10', '#b89230', '#1b1a17', '#d4af37', '#141311', '#8f6f20'];

  function SectionHeader(props) {
    const {
      icon: Icon,
      iconClass = 'text-[#e5c158]',
      title,
      count,
      right,
      Icons: IconsProp,
    } = props || {};
    const Icons = IconsProp || window.Icons || {};
    const ResolvedIcon = Icon || Icons.Sparkles || null;

    return (
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-editorial font-bold text-xl tracking-wide flex items-center gap-2.5 text-[#f7f3e8]">
          <span className="w-7 h-7 rounded-lg bg-[#111114] border border-[#4a3b1b] flex items-center justify-center shrink-0">
            {ResolvedIcon ? <ResolvedIcon className={`w-4 h-4 ${iconClass}`} /> : null}
          </span>
          <span>{title}</span>
          {typeof count === 'number' && (
            <span className="font-sans text-xs font-semibold text-[#9e947f] tabular-nums">
              ({count})
            </span>
          )}
        </h2>
        {right}
      </div>
    );
  }

  function CollapsibleHistory(props) {
    const {
      title,
      count,
      open,
      onToggle,
      children,
      badgeClass = 'text-[#e7c86b]',
      Icons: IconsProp,
    } = props || {};
    const Icons = IconsProp || window.Icons || {};
    const ChevronDownIcon = Icons.ChevronDown || null;

    return (
      <section className="rounded-2xl bg-[#111114] border border-[#2c2518] overflow-hidden">
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={Boolean(open)}
          className="w-full px-4 py-3.5 flex items-center justify-between gap-2 text-left hover:bg-[#16161b] transition"
        >
          <div className="flex items-center gap-2 min-w-0">
            <span className="font-editorial font-bold text-xl text-[#f7f3e8] truncate">
              {title}
            </span>
            {typeof count === 'number' && (
              <span
                className={`text-xs font-bold tabular-nums px-2 py-0.5 rounded-full bg-[#070708] border border-[#3d321c] ${badgeClass}`}
              >
                {count}
              </span>
            )}
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#e7c86b] shrink-0">
            <span>{open ? 'Masquer' : 'Déployer'}</span>
            {ChevronDownIcon ? (
              <ChevronDownIcon
                className={`w-4 h-4 transition-transform ${open ? 'rotate-180' : ''}`}
              />
            ) : null}
          </span>
        </button>
        {open && (
          <div className="px-4 pb-4 pt-2 border-t border-[#2c2518] space-y-2.5">
            {children}
          </div>
        )}
      </section>
    );
  }

  function PunishmentWheelSpinner(props) {
    const {
      wheel,
      onResult,
      disabled,
      buttonLabel = 'Lancer la roue',
      Icons: IconsProp,
    } = props || {};
    const React = window.React;
    const { useState } = React;
    const Icons = IconsProp || window.Icons || {};
    const DiscIcon = Icons.Disc || null;

    const [rotation, setRotation] = useState(0);
    const [isSpinning, setIsSpinning] = useState(false);
    const [lastWin, setLastWin] = useState(null);

    const segments = (wheel && wheel.segments) || [];
    const count = segments.length;

    const spin = () => {
      if (isSpinning || count < 2 || disabled) return;
      if (typeof window.haptic === 'function') window.haptic('spin');
      setIsSpinning(true);
      setLastWin(null);
      const winIndex = Math.floor(Math.random() * count);
      const sliceDeg = 360 / count;
      const centerDeg = (winIndex + 0.5) * sliceDeg;
      const jitter = (Math.random() - 0.5) * (sliceDeg * 0.55);
      const desiredMod = (360 - (centerDeg + jitter) + 360) % 360;
      const delta = (desiredMod - (rotation % 360) + 360) % 360;
      setRotation(rotation + 360 * 5 + delta);
      setTimeout(() => {
        setIsSpinning(false);
        const winner = segments[winIndex];
        setLastWin(winner.label);
        if (typeof window.haptic === 'function') window.haptic('success');
        if (onResult) onResult(winner.label);
      }, 4200);
    };

    if (count < 2) {
      return (
        <div className="p-6 text-center text-sm text-[#a69e8e] bg-[#111114] rounded-2xl border border-[#3a301a]">
          Ajoutez au moins 2 segments à cette roue.
        </div>
      );
    }

    const sliceDeg = 360 / count;
    const radius = 135;
    const cx = 145;
    const cy = 145;

    return (
      <div className="flex flex-col items-center">
        <div className="relative w-[290px] h-[290px] flex items-center justify-center">
          <div className="absolute -top-2 left-1/2 -translate-x-1/2 z-20 drop-shadow-[0_4px_12px_rgba(212,175,55,0.45)]">
            <div className="w-0 h-0 border-l-[12px] border-l-transparent border-r-[12px] border-r-transparent border-t-[24px] border-t-[#f0d475]" />
          </div>
          <svg
            width="290"
            height="290"
            viewBox="0 0 290 290"
            className="rounded-full shadow-[0_0_40px_rgba(212,175,55,0.18)] border-4 border-[#d4af37]"
            style={{
              transform: `rotate(${rotation}deg)`,
              transition: isSpinning ? 'transform 4.2s cubic-bezier(0.15, 0.85, 0.25, 1)' : 'none',
            }}
          >
            {segments.map((seg, i) => {
              const a1 = ((i * sliceDeg - 90) * Math.PI) / 180;
              const a2 = (((i + 1) * sliceDeg - 90) * Math.PI) / 180;
              const d = `M ${cx} ${cy} L ${px(cx, radius, a1)} ${py(cy, radius, a1)} A ${radius} ${radius} 0 ${sliceDeg > 180 ? 1 : 0} 1 ${px(cx, radius, a2)} ${py(cy, radius, a2)} Z`;
              const fill = NOIR_OR_PALETTE[i % NOIR_OR_PALETTE.length];
              const isGoldSlice = fill === '#b89230' || fill === '#d4af37' || fill === '#8f6f20';
              return (
                <g key={seg.id}>
                  <path d={d} fill={fill} stroke="#d4af37" strokeWidth="1.2" />
                  <text
                    x={cx}
                    y={cy - radius * 0.62}
                    fill={isGoldSlice ? '#090806' : '#f5e6b3'}
                    fontSize={count > 7 ? '10' : '11'}
                    fontWeight="700"
                    textAnchor="middle"
                    transform={`rotate(${i * sliceDeg + sliceDeg / 2} ${cx} ${cy})`}
                  >
                    {seg.label.length > 15 ? seg.label.slice(0, 14) + '…' : seg.label}
                  </text>
                </g>
              );
            })}
            <circle cx={cx} cy={cy} r="22" fill="#070708" stroke="#e7c86b" strokeWidth="2.5" />
          </svg>
        </div>
        <button
          type="button"
          onClick={spin}
          disabled={isSpinning || disabled}
          className="mt-6 px-7 py-3 rounded-xl font-extrabold gold-btn active:scale-[0.98] shadow-[0_10px_28px_rgba(212,175,55,0.25)] disabled:opacity-50 transition flex items-center gap-2"
        >
          {DiscIcon ? <DiscIcon className={`w-5 h-5 ${isSpinning ? 'animate-spin' : ''}`} /> : null}
          {isSpinning ? 'La roue tourne...' : buttonLabel}
        </button>
        {lastWin && (
          <div className="mt-4 px-5 py-3 rounded-2xl bg-[#16130b] border border-[#d4af37] text-center shadow-[0_0_24px_rgba(212,175,55,0.15)] animate-haptic-pop">
            <p className="text-[10px] uppercase tracking-[0.22em] text-[#d4af37] font-bold">
              Sentence attribuée
            </p>
            <p className="text-lg font-extrabold gold-text mt-0.5">{lastWin}</p>
          </div>
        )}
      </div>
    );
  }

  window.SectionHeader = SectionHeader;
  window.CollapsibleHistory = CollapsibleHistory;
  window.PunishmentWheelSpinner = PunishmentWheelSpinner;
})();
