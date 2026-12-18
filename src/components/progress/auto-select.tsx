"use client";

/** A drop-down inside a GET form that reloads the page as soon as a value is picked. */
export function AutoSelect({ id, name, label, value, options, placeholder, disabled, reset = [] }: {
  id: string;
  name: string;
  label: string;
  value: string;
  options: { v: string; t: string }[];
  placeholder?: string;
  disabled?: boolean;
  /** Fields after this one, cleared when it changes so they pick fresh defaults. */
  reset?: string[];
}) {
  return (
    <div className="min-w-0">
      <label className="label" htmlFor={id}>{label}</label>
      <select
        id={id}
        name={name}
        defaultValue={value}
        disabled={disabled}
        className="input"
        onChange={(e) => {
          const form = e.currentTarget.form;
          if (!form) return;
          for (const r of reset) {
            const el = form.elements.namedItem(r);
            if (el instanceof HTMLSelectElement || el instanceof HTMLInputElement) el.disabled = true;
          }
          form.requestSubmit();
        }}
      >
        {placeholder != null && <option value="">{placeholder}</option>}
        {options.map((o) => <option key={o.v} value={o.v}>{o.t}</option>)}
      </select>
    </div>
  );
}
