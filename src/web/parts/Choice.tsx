interface Props<Value extends string> {
  label: string;
  options: Readonly<Record<Value, string>>;
  value: Value | null;
  onChange: (value: Value) => void;
}

/** A short list of answers of which one can be picked. */
export function Choice<Value extends string>({ label, options, value, onChange }: Props<Value>) {
  return (
    <div className="choice" role="group" aria-label={label}>
      {(Object.keys(options) as Value[]).map((option) => (
        <button key={option} type="button" aria-pressed={value === option} onClick={() => onChange(option)}>
          {options[option]}
        </button>
      ))}
    </div>
  );
}
