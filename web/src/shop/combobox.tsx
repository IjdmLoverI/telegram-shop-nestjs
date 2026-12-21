import { useQuery } from '@tanstack/react-query';
import { type KeyboardEvent, useEffect, useId, useState } from 'react';
import { problemText, useTexts } from './texts.ts';

export interface Option {
  id: string;
  label: string;
}

/** A search field with a list, after the ARIA combobox pattern. */
export function Combobox<T extends Option>({
  label,
  hint,
  chosen,
  onChoose,
  search,
  searchKey,
  minLength,
  disabled = false,
  error,
}: {
  label: string;
  hint: string;
  chosen: T | null;
  onChoose: (option: T | null) => void;
  search: (query: string) => Promise<T[]>;
  searchKey: string;
  minLength: number;
  disabled?: boolean;
  error?: string;
}) {
  const t = useTexts();
  const id = useId();
  const [text, setText] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const query = useDelayed((text ?? '').trim());
  const enabled = open && query.length >= minLength;
  const {
    data,
    error: failure,
    isFetching,
  } = useQuery({
    queryKey: [searchKey, query],
    queryFn: () => search(query),
    enabled,
    staleTime: 60_000,
  });
  const options = enabled ? (data ?? []) : [];

  const choose = (option: T) => {
    onChoose(option);
    setText(null);
    setOpen(false);
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape') return setOpen(false);
    if (event.key === 'Enter' && open && options[active]) {
      event.preventDefault();
      return choose(options[active]);
    }
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    setOpen(true);
    if (options.length > 0) setActive((active + step + options.length) % options.length);
  };

  const status = () => {
    if (!enabled) return null;
    if (isFetching) return t.searching;
    if (failure) return problemText(t, failure);
    return options.length > 0 ? t.found(options.length) : t.nothingFound;
  };

  return (
    <div className="relative">
      <label htmlFor={id} className="mb-1.5 block">
        {label}
      </label>
      <input
        id={id}
        role="combobox"
        type="text"
        autoComplete="off"
        className="field"
        placeholder={hint}
        disabled={disabled}
        value={text ?? chosen?.label ?? ''}
        aria-expanded={open && options.length > 0}
        aria-controls={`${id}-list`}
        aria-autocomplete="list"
        aria-activedescendant={open && options[active] ? `${id}-${active}` : undefined}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        onFocus={() => setOpen(true)}
        onBlur={() => {
          setOpen(false);
          setText(null);
        }}
        onChange={(event) => {
          setText(event.target.value);
          if (chosen) onChoose(null);
          setActive(0);
          setOpen(true);
        }}
        onKeyDown={onKeyDown}
      />
      <ul
        id={`${id}-list`}
        role="listbox"
        aria-label={label}
        hidden={!open || options.length === 0}
        className="panel absolute inset-x-0 top-full z-10 mt-1 max-h-72 overflow-y-auto py-1 shadow-lg"
      >
        {options.map((option, index) => (
          <li
            key={option.id}
            id={`${id}-${index}`}
            role="option"
            aria-selected={index === active}
            className="flex min-h-11 cursor-pointer items-center px-3.5 py-2 leading-snug aria-selected:bg-paper"
            // The field must not lose focus before the click counts.
            onMouseDown={(event) => event.preventDefault()}
            onMouseMove={() => setActive(index)}
            onClick={() => choose(option)}
          >
            {option.label}
          </li>
        ))}
      </ul>
      <p role="status" className="mt-1 text-sm text-muted empty:hidden">
        {status()}
      </p>
      {error && (
        <p id={`${id}-error`} className="mt-1 text-sm text-thread">
          {error}
        </p>
      )}
    </div>
  );
}

/** Waits until the person stops typing. */
function useDelayed(value: string): string {
  const [delayed, setDelayed] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDelayed(value), 250);
    return () => clearTimeout(timer);
  }, [value]);
  return delayed;
}
