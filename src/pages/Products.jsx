import { useMemo } from "react";
import { Navigate, useSearchParams } from "react-router-dom";
import { STORE_CONFIG } from "../config";
import { LENS_CATEGORY, SORTS, getCategories, getColors, getGenders, queryProducts } from "../catalog";
import usePageMeta from "../hooks/usePageMeta";
import ProductList, { Chips } from "../components/ProductList";

export default function Products() {
  const [params, setParams] = useSearchParams();

  // every filter list is generated from products.js
  const categories = useMemo(getCategories, []);
  const genders = useMemo(() => getGenders(), []);
  const colors = useMemo(getColors, []);

  const pick = (key, valid) => (valid.includes(params.get(key)) ? params.get(key) : "All");
  const category = pick("category", categories);
  const gender = pick("gender", genders);
  const color = pick("color", colors);
  const q = params.get("q") || "";
  const sort = SORTS.some((s) => s.value === params.get("sort")) ? params.get("sort") : "featured";

  const update = (patch) => {
    const next = new URLSearchParams(params);
    Object.entries(patch).forEach(([k, v]) => {
      if (!v || v === "All" || (k === "sort" && v === "featured")) next.delete(k);
      else next.set(k, v);
    });
    setParams(next, { replace: true });
  };

  const list = useMemo(
    () => queryProducts({ category, gender, color, q, sort }),
    [category, gender, color, q, sort]
  );

  const active = [
    category !== "All" && { key: "category", label: category },
    gender !== "All" && { key: "gender", label: gender },
    color !== "All" && { key: "color", label: color },
    q && { key: "q", label: `“${q}”` },
  ].filter(Boolean);

  let heading = "All eyewear";
  if (gender !== "All" && category === "All") heading = `${gender}'s eyewear`;
  else if (gender === "All" && category !== "All") heading = category;
  else if (gender !== "All" && category !== "All") heading = `${gender}'s ${category.toLowerCase()}`;

  usePageMeta(
    `${heading === "All eyewear" ? "Eyewear" : heading} in Pakistan | ${STORE_CONFIG.name}`,
    `Browse ${heading.toLowerCase()} from ${STORE_CONFIG.name}. Compare product photos, frame details and PKR prices; delivery is available across Pakistan.`,
    {
      noIndex: Boolean(q || color !== "All" || params.has("sort")),
      canonicalPath: (() => {
        const canonicalParams = new URLSearchParams();
        if (category !== "All") canonicalParams.set("category", category);
        if (gender !== "All") canonicalParams.set("gender", gender);
        const query = canonicalParams.toString();
        return query ? `/products?${query}` : "/products";
      })(),
    }
  );

  // Contact lenses have their own page with lens filters
  if (category === LENS_CATEGORY) return <Navigate to={q ? `/contact-lenses?q=${encodeURIComponent(q)}` : "/contact-lenses"} replace />;

  return (
    <>
      <header className="page-band">
        <div className="container">
          <h1 className="page-title">{heading}</h1>
          <p>Frames chosen for comfort, clarity and everyday style.</p>
        </div>
      </header>

      <ProductList
        list={list}
        q={q}
        sort={sort}
        active={active}
        update={update}
        onClear={() => setParams({}, { replace: true })}
        searchLabel="Search products"
        placeholder="Search by name, colour or material"
      >
        <Chips label="Category" value={category} options={categories} onPick={(v) => update({ category: v })} />
        {genders.length > 0 && (
          <Chips label="For" value={gender} options={genders} onPick={(v) => update({ gender: v })} />
        )}
        {colors.length > 1 && (
          <Chips label="Colour" value={color} options={colors} onPick={(v) => update({ color: v })} />
        )}
      </ProductList>
    </>
  );
}
