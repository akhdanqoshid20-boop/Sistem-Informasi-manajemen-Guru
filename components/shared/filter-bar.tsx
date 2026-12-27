"use client";

import { Search } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Input, Select } from "@/components/ui/form";
import { useFilters } from "@/hooks/use-filters";
import { cn } from "@/lib/utils";

export type FilterDef =
  | { type: "select"; name: string; label: string; options: { value: string; label: string }[]; all?: string; value?: string; resets?: string[] }
  | { type: "date" | "month"; name: string; label: string; value?: string; max?: string; resets?: string[] }
  | { type: "search"; name: string; label: string; placeholder: string };

export function FilterBar({ filters, children }: { filters: FilterDef[]; children?: ReactNode }) {
  const { get, set, pending } = useFilters();
  return (
    <div className={cn("no-print mb-5 grid grid-cols-2 items-end gap-3 sm:flex sm:flex-wrap", pending && "opacity-70")} aria-busy={pending}>
      {filters.map((f) => (
        <label key={f.name} className={cn("block space-y-1 text-xs font-semibold text-muted-foreground", f.type === "search" ? "col-span-2 sm:min-w-64 sm:flex-1" : "sm:w-44")}>
          <span>{f.label}</span>
          {f.type === "search" ? <SearchInput key={f.name} initial={get(f.name)} placeholder={f.placeholder} onSearch={(v) => set({ [f.name]: v })} />
            : f.type === "select" ? (
              <Select value={get(f.name) || f.value || ""} onChange={(e) => set({ [f.name]: e.target.value, ...reset(f.resets) })}>
                {f.all !== undefined && <option value="">{f.all}</option>}
                {f.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </Select>
            ) : <Input type={f.type} value={get(f.name) || f.value || ""} max={f.max} onChange={(e) => set({ [f.name]: e.target.value, ...reset(f.resets) })} />}
        </label>
      ))}
      {children}
    </div>
  );
}

const reset = (names?: string[]) => Object.fromEntries((names ?? []).map((n) => [n, null]));

function SearchInput({ initial, placeholder, onSearch }: { initial: string; placeholder: string; onSearch: (v: string) => void }) {
  const [value, setValue] = useState(initial);
  const cb = useRef(onSearch);
  useEffect(() => { cb.current = onSearch; });
  useEffect(() => {
    if (value === initial) return;
    const t = setTimeout(() => cb.current(value.trim()), 350);
    return () => clearTimeout(t);
  }, [value, initial]);
  return (
    <span className="relative block">
      <Search className="pointer-events-none absolute left-3 top-3 size-4" aria-hidden />
      <Input type="search" className="pl-9 font-normal" value={value} placeholder={placeholder} onChange={(e) => setValue(e.target.value)} />
    </span>
  );
}
