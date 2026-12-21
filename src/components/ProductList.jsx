import { useState } from "react";
import { Search, SlidersHorizontal, X } from "lucide-react";
import { SORTS } from "../catalog";
import ProductCard from "./ProductCard";

export function Chips({ label, value, options, onPick }) {
  return (
    <div className="filter-group" role="group" aria-label={label}>
      <span className="filter-label">{label}</span>
      <div className="chips">
        {["All", ...options].map((o) => (
          <button
            key={o}
            type="button"
            className={o === value ? "chip active" : "chip"}
            aria-pressed={o === value}
            onClick={() => onPick(o)}
          >
            {o}
          </button>
        ))}
      </div>
    </div>
  );
}

// Search, sorting, filter chips (children) and the product grid, shared by the
// Products and Contact Lenses pages
export default function ProductList({ list, q, sort, active, update, onClear, searchLabel, placeholder, children }) {
  const [filtersOpen, setFiltersOpen] = useState(false);
  return (
    <div className="container page products-page">
      <div className="toolbar">
        <label className="search">
          <span className="visually-hidden">{searchLabel}</span>
          <Search size={18} aria-hidden="true" />
          <input
            type="search"
            placeholder={placeholder}
            value={q}
            onChange={(e) => update({ q: e.target.value })}
          />
        </label>
        <label className="sort">
          <span>Sort by</span>
          <select value={sort} onChange={(e) => update({ sort: e.target.value })}>
            {SORTS.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          className="btn btn-outline filters-toggle"
          aria-expanded={filtersOpen}
          aria-controls="filters"
          onClick={() => setFiltersOpen((o) => !o)}
        >
          <SlidersHorizontal size={16} aria-hidden="true" /> Filters{active.length ? ` (${active.length})` : ""}
        </button>
      </div>

      <div id="filters" className={filtersOpen ? "filters open" : "filters"}>
        {children}
        <button
          type="button"
          className="btn btn-primary filters-done"
          onClick={() => {
            setFiltersOpen(false);
            document.getElementById("results")?.scrollIntoView({ block: "start" });
          }}
        >
          Show {list.length} {list.length === 1 ? "product" : "products"}
        </button>
      </div>

      <div className="result-bar" id="results">
        <p className="result-count" aria-live="polite">
          {list.length} {list.length === 1 ? "product" : "products"}
        </p>
        {active.length > 0 && (
          <div className="active-tags">
            {active.map((a) => (
              <button key={a.key} type="button" className="tag-btn" onClick={a.onRemove || (() => update({ [a.key]: "" }))}>
                {a.label} <X size={14} aria-label="Remove filter" />
              </button>
            ))}
            <button type="button" className="link-btn" onClick={onClear}>
              Clear all
            </button>
          </div>
        )}
      </div>

      {list.length ? (
        <div className="grid">
          {list.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      ) : (
        <div className="empty">
          <h2>No products found</h2>
          <p>Try another category or search term.</p>
          <button type="button" className="btn btn-primary" onClick={onClear}>
            Clear filters
          </button>
        </div>
      )}
    </div>
  );
}
