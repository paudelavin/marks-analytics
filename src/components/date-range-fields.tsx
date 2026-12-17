/** "From" and "To" date inputs for a GET filter form. */
export function DateRangeFields({ from, to, label = "Date" }: { from: string; to: string; label?: string }) {
  return (
    <fieldset className="flex items-end gap-2">
      <div>
        <label className="label" htmlFor="f-from">{label} from</label>
        <input id="f-from" type="date" name="from" defaultValue={from} className="input w-40" />
      </div>
      <div>
        <label className="label" htmlFor="f-to">to</label>
        <input id="f-to" type="date" name="to" defaultValue={to} className="input w-40" />
      </div>
    </fieldset>
  );
}
