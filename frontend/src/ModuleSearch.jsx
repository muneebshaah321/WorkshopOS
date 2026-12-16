import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, Search } from "lucide-react";

export default function ModuleSearch({ items, placeholder = "Search modules..." }) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const navigate = useNavigate();

  const results = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    if (!normalizedQuery) return [];
    return items.filter((item) =>
      `${item.label} ${item.description || ""}`.toLowerCase().includes(normalizedQuery)
    ).slice(0, 7);
  }, [items, query]);

  const inputRef = useRef(null);

  // Ctrl/Cmd+K focuses the search from anywhere.
  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        inputRef.current?.focus();
        setOpen(true);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    const closeOnOutsidePointer = (event) => {
      if (rootRef.current && !rootRef.current.contains(event.target)) setOpen(false);
    };
    document.addEventListener("pointerdown", closeOnOutsidePointer);
    return () => document.removeEventListener("pointerdown", closeOnOutsidePointer);
  }, []);

  const select = (item) => {
    navigate(item.path);
    setQuery("");
    setOpen(false);
  };

  const onKeyDown = (event) => {
    if (event.key === "Escape") {
      setOpen(false);
      setQuery("");
    } else if (event.key === "Enter" && open && results[0]) {
      event.preventDefault();
      select(results[0]);
    }
  };

  return (
    <div className="module-search" ref={rootRef}>
      <Search size={16} aria-hidden="true" />
      <input
        ref={inputRef}
        type="search"
        role="combobox"
        aria-label="Search modules"
        aria-expanded={open && Boolean(query.trim())}
        aria-controls="module-search-results"
        autoComplete="off"
        placeholder={placeholder}
        value={query}
        onFocus={() => setOpen(true)}
        onChange={(event) => {
          setQuery(event.target.value);
          setOpen(true);
        }}
        onKeyDown={onKeyDown}
      />
      {!query && <kbd className="search-kbd" aria-hidden="true">Ctrl K</kbd>}
      {open && query.trim() && (
        <div className="module-search-results" id="module-search-results" role="listbox">
          {results.length ? results.map((item) => (
            <button
              type="button"
              role="option"
              aria-selected="false"
              className="module-search-result"
              key={item.path}
              onClick={() => select(item)}
            >
              <span>
                <strong>{item.label}</strong>
                {item.description && <small>{item.description}</small>}
              </span>
              <ArrowRight size={15} aria-hidden="true" />
            </button>
          )) : (
            <div className="module-search-empty" role="status">No accessible modules match.</div>
          )}
        </div>
      )}
    </div>
  );
}