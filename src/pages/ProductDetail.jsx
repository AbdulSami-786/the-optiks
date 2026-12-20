import { useEffect, useMemo, useRef, useState } from "react";
import { Link, Navigate, useNavigate, useParams } from "react-router-dom";
import { Check, PackageCheck, RefreshCw, ShieldCheck, Truck } from "lucide-react";
import { STORE_CONFIG } from "../config";
import { MAX_QTY, formatPrice, getProduct, parsePower } from "../utils";
import { buildStockWhatsAppUrl } from "../services/orderService";
import { categoryUrl, getRelated, isLens, productImages, productUrl } from "../catalog";
import { useCart } from "../context/CartContext";
import usePageMeta from "../hooks/usePageMeta";
import Img from "../components/Img";
import LensPower from "../components/LensPower";
import ProductCard from "../components/ProductCard";
import QtyControl from "../components/QtyControl";
import SectionTitle from "../components/SectionTitle";
import ZoomImage from "../components/ZoomImage";
import NotFound from "./NotFound";

export default function ProductPage() {
  const { id } = useParams();
  const product = getProduct(id);
  // /product/1001 also works for lenses, but the readable address is the real one
  if (product?.slug && id !== product.slug) return <Navigate to={productUrl(product)} replace />;
  return <ProductDetail key={id} product={product} />;
}

function ProductDetail({ product }) {
  const navigate = useNavigate();
  const { addItem } = useCart();
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);
  const [imgIndex, setImgIndex] = useState(0);
  const timer = useRef(null);

  const lens = Boolean(product && isLens(product));
  const [rxMode, setRxMode] = useState("enter");
  const [rx, setRx] = useState({ right: "", left: "" });
  const [rxErrors, setRxErrors] = useState({});
  const related = useMemo(() => (product ? getRelated(product, 4) : []), [product]);
  const gallery = product ? productImages(product) : [];
  const siteUrl = (import.meta.env.VITE_SITE_URL || STORE_CONFIG.siteUrl).replace(/\/+$/, "");
  const productSchema = product
    ? [
        {
          "@context": "https://schema.org",
          "@type": "Product",
          name: product.name,
          description: product.description,
          ...(product.brand && { brand: { "@type": "Brand", name: product.brand } }),
          sku: product.model || String(product.id),
          image: gallery.map((src) => new URL(src, `${siteUrl}/`).href),
          offers: {
            "@type": "Offer",
            price: Number(product.price),
            priceCurrency: STORE_CONFIG.currency,
            // Stock we have not counted is never advertised as in stock
            ...(product.inventory !== "unverified" && {
              availability: `https://schema.org/${product.available ? "InStock" : "OutOfStock"}`,
            }),
            url: new URL(productUrl(product), `${siteUrl}/`).href,
          },
        },
        {
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "Home", item: new URL("/", `${siteUrl}/`).href },
            {
              "@type": "ListItem",
              position: 2,
              name: product.category,
              item: new URL(categoryUrl(product.category), `${siteUrl}/`).href,
            },
            { "@type": "ListItem", position: 3, name: product.name, item: new URL(productUrl(product), `${siteUrl}/`).href },
          ],
        },
      ]
    : [];

  usePageMeta(
    product ? `${product.name} ${product.category} | ${STORE_CONFIG.name}` : `Product not found | ${STORE_CONFIG.name}`,
    product ? `${product.name} ${product.category}. ${product.description} Price: ${formatPrice(product.price)}.` : "",
    {
      noIndex: !product,
      image: product ? gallery[0] : "/images/logo-small.png",
      openGraphType: product ? "product" : "website",
      schema: productSchema,
    }
  );
  useEffect(() => () => clearTimeout(timer.current), []);

  if (!product) return <NotFound product manageMeta={false} />;
  const unavailable = !product.available;

  // Returns the checked lens powers, or null (and shows the problem) when they need fixing
  const readPowers = () => {
    if (!lens || rxMode === "later") return {};
    const right = parsePower(rx.right, product);
    const left = parsePower(rx.left, product);
    const errors = { right: right.error, left: left.error };
    if (!errors.right && !errors.left && !right.value && !left.value)
      errors.right = "Enter your power, or choose to confirm it later.";
    setRxErrors(errors);
    const bad = errors.right ? "right" : errors.left ? "left" : "";
    if (bad) document.getElementById(`rx-${bad}`)?.focus();
    return bad ? null : { right: right.value, left: left.value };
  };
  const handleAdd = () => {
    const options = readPowers();
    if (!options) return;
    addItem(product.id, qty, options);
    setAdded(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setAdded(false), 4000);
  };
  const handlePlaceOrder = () => {
    const options = readPowers();
    if (!options) return;
    addItem(product.id, qty, options);
    navigate("/checkout");
  };

  const details = (
    lens
      ? [
          ["Brand", product.brand],
          ["Type", [product.productType, product.focalType].filter(Boolean).join(", ")],
          ["Colour", product.colors.join(", ")],
          ["Replacement", product.duration || "Follow the schedule on the box"],
          ["Pack", product.pack || "Ask us for the pack size"],
          ["Material", product.specs.material],
          ["Water content", product.specs.waterContent],
          ["Base curve", product.specs.baseCurve],
          ["Diameter", product.specs.diameter],
          ["Power range", product.powerRange],
        ]
      : [
          ["Category", product.category],
          ["Gender", product.gender],
          ["Size", product.size],
        ]
  ).filter(([, v]) => v);

  return (
    <div className="container page">
      <nav className="crumbs" aria-label="Breadcrumb">
        <Link to="/">Home</Link>
        <span aria-hidden="true">/</span>
        <Link to={categoryUrl(product.category)}>{product.category}</Link>
        <span aria-hidden="true">/</span>
        <span aria-current="page">{product.name}</span>
      </nav>

      <div className="pd">
        <div className="pd-gallery">
          <div className="pd-media">
            <ZoomImage src={gallery[imgIndex]} alt={`${product.name} ${product.category}`} />
          </div>
          {gallery.length > 1 && (
            <ul className="thumbs" aria-label="Product photos">
              {gallery.map((src, i) => (
                <li key={src}>
                  <button
                    type="button"
                    className={i === imgIndex ? "thumb active" : "thumb"}
                    aria-label={`Show photo ${i + 1}`}
                    aria-pressed={i === imgIndex}
                    onClick={() => setImgIndex(i)}
                  >
                    <Img src={src} alt="" sizes="76px" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="pd-info">
          <p className="pd-cat">{lens ? product.brand : product.category}</p>
          <h1>{product.name}</h1>
          <p className="pd-price">{formatPrice(product.price)}</p>
          <p className="pd-desc">{product.description}</p>

          {unavailable ? (
            <p className="notice">This product is currently unavailable.</p>
          ) : (
            <>
              {product.inventory === "unverified" && (
                <p className="notice">
                  We confirm stock with you before dispatch.{" "}
                  <a href={buildStockWhatsAppUrl(product)} target="_blank" rel="noopener noreferrer">Ask if it is available</a>
                </p>
              )}
              {lens && (
                <LensPower
                  product={product}
                  mode={rxMode}
                  onMode={setRxMode}
                  values={rx}
                  errors={rxErrors}
                  onChange={(key, value) => {
                    setRx((v) => ({ ...v, [key]: value }));
                    setRxErrors({});
                  }}
                />
              )}
              <div className="pd-qty">
                <span>Quantity</span>
                <QtyControl value={qty} onChange={(v) => setQty(Math.min(MAX_QTY, Math.max(1, v)))} label="Quantity" />
              </div>

              <div className="pd-actions">
                <button type="button" className="btn btn-primary btn-block" onClick={handleAdd}>
                  Add to cart
                </button>
                <button type="button" className="btn btn-outline btn-block" onClick={handlePlaceOrder}>
                  Place order
                </button>
              </div>

              <p className="added" role="status">
                {added && (
                  <>
                    <Check size={16} aria-hidden="true" /> Added to cart. <Link to="/cart">View cart</Link>
                  </>
                )}
              </p>
            </>
          )}

          <ul className="pd-perks">
            <li><Truck size={20} strokeWidth={1.4} aria-hidden="true" /> Delivery across Pakistan</li>
            {lens ? (
              <li><PackageCheck size={20} strokeWidth={1.4} aria-hidden="true" /> Power and pack confirmed before dispatch</li>
            ) : (
              <>
                <li><RefreshCw size={20} strokeWidth={1.4} aria-hidden="true" /> Easy exchange</li>
                <li><ShieldCheck size={20} strokeWidth={1.4} aria-hidden="true" /> Quality checked before dispatch</li>
              </>
            )}
          </ul>

          <details className="acc" open>
            <summary>{lens ? "Lens details" : "Frame details"}</summary>
            <dl className="pd-details">
              {details.map(([k, v]) => (
                <div key={k}>
                  <dt>{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
          </details>
          {lens && (
            <details className="acc">
              <summary>Wear them safely</summary>
              <p>
                Contact lenses must be fitted by an eye-care professional, even when they have no power. Wash your hands
                first, never share lenses, replace them on schedule, and remove them and seek advice if your eyes become
                red or sore.
              </p>
            </details>
          )}
          <details className="acc">
            <summary>{lens ? "Delivery" : "Delivery and exchange"}</summary>
            <p>
              We deliver across Pakistan. Standard delivery is {formatPrice(STORE_CONFIG.deliveryFee)}. {lens
                ? "Our team contacts you to confirm your order before it is sent."
                : "If the frame does not suit you, message us on WhatsApp and we will help with an exchange."}
            </p>
          </details>
        </div>
      </div>

      {related.length > 0 && (
        <section className="related" aria-labelledby="rel-title">
          <SectionTitle id="rel-title">You may also like</SectionTitle>
          <div className="grid">
            {related.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
