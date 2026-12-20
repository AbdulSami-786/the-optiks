import { useMemo } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { STORE_CONFIG } from "../config";
import { applyFilters, getLensFilters, lensCollections, lensGroup, lenses, sortProducts } from "../catalog";
import usePageMeta from "../hooks/usePageMeta";
import ProductList, { Chips } from "../components/ProductList";
import NotFound from "./NotFound";

export default function ContactLensesPage() {
  const path = (useParams()["*"] || "").replace(/\/+$/, "");
  const collection = lensCollections.find((c) => c.path === path);
  return collection ? <LensCollection key={path} collection={collection} /> : <NotFound />;
}

function LensCollection({ collection }) {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const base = useMemo(() => lenses.filter(collection.match), [collection]);
  const filters = useMemo(() => getLensFilters(base), [base]);
  const siteUrl = (import.meta.env.VITE_SITE_URL || STORE_CONFIG.siteUrl).replace(/\/+$/, "");
  const trail = [
    { name: "Home", url: "/" },
    { name: "Contact Lenses", url: "/contact-lenses" },
    ...(collection.path ? [{ name: collection.label, url: collection.url }] : []),
  ];
  usePageMeta(`${collection.heading} in Pakistan | ${STORE_CONFIG.name}`, `${collection.text} Delivery across Pakistan.`, {
    noIndex: [...params.keys()].length > 0,
    canonicalPath: collection.url,
    schema: {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: trail.map((t, i) => ({ "@type": "ListItem", position: i + 1, name: t.name, item: `${siteUrl}${t.url}` })),
    },
  });

  const update = (patch) => {
    const next = new URLSearchParams(params);
    Object.entries(patch).forEach(([k, v]) => {
      if (!v || v === "All" || (k === "sort" && v === "featured")) next.delete(k);
      else next.set(k, v);
    });
    setParams(next, { replace: true });
  };

  const q = params.get("q") || "";
  const picked = Object.fromEntries(filters.map((f) => [f.key, f.options.includes(params.get(f.key)) ? params.get(f.key) : "All"]));
  const selected = Object.fromEntries(Object.entries(picked).filter(([, v]) => v !== "All").map(([k, v]) => [k, [v]]));
  const sort = params.get("sort") || "featured";
  const list = sortProducts(applyFilters(base, selected, q), sort);

  const types = lensGroup("type");
  const type = types.find((t) => collection.path.split("/")[0] === t.path);
  const active = [
    ...(collection.path ? [{ key: "collection", label: collection.heading, onRemove: () => navigate("/contact-lenses") }] : []),
    ...Object.entries(selected).map(([key, [label]]) => ({ key, label })),
    ...(q ? [{ key: "q", label: `“${q}”` }] : []),
  ];

  return (
    <>
      <header className="page-band">
        <div className="container">
          <h1 className="page-title">{collection.heading}</h1>
          <p>{collection.text}</p>
        </div>
      </header>
      <ProductList
        list={list}
        q={q}
        sort={sort}
        active={active}
        update={update}
        onClear={() => (collection.path ? navigate("/contact-lenses") : setParams({}, { replace: true }))}
        searchLabel="Search contact lenses"
        placeholder="Search by name, brand or colour"
      >
        <div className="filter-group" role="group" aria-label="Lens type">
          <span className="filter-label">Type</span>
          <div className="chips">
            {[{ url: "/contact-lenses", label: "All" }, ...types].map((t) => {
              const on = t.path === type?.path;
              return <Link key={t.url} to={t.url} className={on ? "chip active" : "chip"} aria-current={on ? "page" : undefined}>{t.label}</Link>;
            })}
          </div>
        </div>
        {filters.map((f) => (
          <Chips key={f.key} label={f.label} value={picked[f.key]} options={f.options} onPick={(v) => update({ [f.key]: v })} />
        ))}
      </ProductList>
    </>
  );
}
