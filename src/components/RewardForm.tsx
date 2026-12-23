export interface RewardFormValues {
  days: number;
  title: string;
  note: string;
}

export function RewardForm({
  initial,
  submitLabel,
  thresholdLabel,
  thresholdPlaceholder,
  onSubmit,
  onCancel,
}: {
  initial?: RewardFormValues;
  submitLabel: string;
  thresholdLabel: string;
  thresholdPlaceholder?: string;
  onSubmit: (values: RewardFormValues) => void;
  onCancel: () => void;
}) {
  return (
    <form
      className="form"
      style={{ marginBottom: 18 }}
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        const title = String(data.get("title")).trim();
        if (!title) return;
        onSubmit({ days: Number(data.get("days")), title, note: String(data.get("note")).trim() });
      }}
    >
      <label>
        {thresholdLabel}
        <input name="days" type="number" inputMode="numeric" min={1} step={1} required defaultValue={initial?.days} placeholder={thresholdPlaceholder} />
      </label>
      <label>
        Reward
        <input name="title" required maxLength={60} defaultValue={initial?.title} placeholder="Bali trip" />
      </label>
      <label className="all">
        Note, optional
        <textarea name="note" rows={2} maxLength={200} defaultValue={initial?.note} placeholder="Two weeks, booked for the day I hit it" />
      </label>
      <button className="btn solid">{submitLabel}</button>
      <button type="button" className="btn" onClick={onCancel}>
        Cancel
      </button>
    </form>
  );
}
