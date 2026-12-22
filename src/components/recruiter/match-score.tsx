/** AI score with a coloured bar: ≥ 75, 50–74, < 50 (W12; same bands as APP-02 AC2). */
export function MatchScore({ score }: { score: number }) {
  const color =
    score >= 75
      ? "bg-emerald-500"
      : score >= 50
        ? "bg-amber-500"
        : "bg-red-500";
  return (
    <span
      className="inline-block w-12"
      title="Điểm do AI chấm, chỉ để tham khảo"
    >
      <span className="block font-semibold tabular-nums">{score}</span>
      <span className="mt-1 block h-1 rounded-full bg-muted">
        <span
          className={`block h-1 rounded-full ${color}`}
          style={{ width: `${score}%` }}
        />
      </span>
    </span>
  );
}
