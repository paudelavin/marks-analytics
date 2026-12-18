"use client";

import { useT } from "@/lib/i18n/client";
/** "From" and "To" date inputs for a GET filter form. */
export function DateRangeFields({ from, to, label = "Date" }: { from: string; to: string; label?: string }) {
  const t = useT();
  return (
    <fieldset className="flex items-end gap-2">
      <div>
        <label className="label" htmlFor="f-from">{t("{label} from", { label: t(label) })}</label>
        <input id="f-from" type="date" name="from" defaultValue={from} className="input w-40" />
      </div>
      <div>
        <label className="label" htmlFor="f-to">{t("to")}</label>
        <input id="f-to" type="date" name="to" defaultValue={to} className="input w-40" />
      </div>
    </fieldset>
  );
}
