"use client";
import React, { useEffect, useState } from "react";
import { Search, X } from "lucide-react";
import { inputCls } from "@/components/ui";

interface SearchInputProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  delayMs?: number;
  className?: string;
}

/** Debounced search input to avoid re-filtering or querying on every keystroke. */
const SearchInput = React.memo(function SearchInput({
  value,
  onChange,
  placeholder = "Search...",
  delayMs = 200,
  className = "w-64",
}: SearchInputProps) {
  const [localValue, setLocalValue] = useState(value);

  useEffect(() => {
    setLocalValue(value);
  }, [value]);

  useEffect(() => {
    if (localValue === value) return;
    const timer = setTimeout(() => {
      onChange(localValue);
    }, delayMs);
    return () => clearTimeout(timer);
  }, [localValue, value, delayMs, onChange]);

  return (
    <div className={`relative ${className}`}>
      <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
      <input
        type="text"
        placeholder={placeholder}
        value={localValue}
        onChange={(e) => setLocalValue(e.target.value)}
        className={`${inputCls} pl-9 pr-8 py-2 text-xs`}
      />
      {localValue && (
        <button
          type="button"
          onClick={() => {
            setLocalValue("");
            onChange("");
          }}
          aria-label="Clear search"
          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#3A0F34] dark:hover:text-[#f6f1f7] cursor-pointer"
        >
          <X size={13} />
        </button>
      )}
    </div>
  );
});

export default SearchInput;
