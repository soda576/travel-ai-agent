type Option<T extends string> = {
  label: string;
  value: T;
};

type Props<T extends string> = {
  title: string;
  options: Option<T>[];
  value?: T;
  values?: string[];
  multi?: boolean;
  onChange: (value: T) => void;
};

export default function FilterGroup<T extends string>({ title, options, value, values = [], multi, onChange }: Props<T>) {
  return (
    <div>
      <p className="mb-2 text-sm font-black">{title}</p>
      <div className="flex gap-2 overflow-x-auto pb-1">
        {options.map((option) => {
          const active = multi ? values.includes(option.value) : value === option.value;
          return (
            <button key={option.value} onClick={() => onChange(option.value)} className={`chip ${active ? "chip-active" : ""}`}>
              {option.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
