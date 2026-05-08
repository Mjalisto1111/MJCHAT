const PresenceDot = ({ activeNow }) => (
  <span
    className={`inline-block size-2.5 rounded-full ${
      activeNow ? 'bg-emerald-400 shadow-[0_0_12px_rgba(16,185,129,0.9)]' : 'bg-slate-500'
    }`}
  />
)

export default PresenceDot
