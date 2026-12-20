import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Check, ShoppingBag } from "lucide-react";
import Img from "./Img";
import { useCart } from "../context/CartContext";
import { isLens, productImages, productUrl } from "../catalog";
import { formatPrice } from "../utils";

export default function ProductCard({ product }) {
  const { addItem } = useCart();
  const [added, setAdded] = useState(false);
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);

  const add = () => {
    addItem(product.id, 1);
    setAdded(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setAdded(false), 1800);
  };

  const [main, hover] = productImages(product); // optional second photo, shown on hover
  const url = productUrl(product);
  const lens = isLens(product);

  return (
    <article className="card">
      <Link to={url} className={lens ? "card-media card-media-lens" : "card-media"} tabIndex={-1} aria-hidden="true">
        <Img src={main} sizes="(max-width: 640px) 50vw, 320px" alt="" className="card-img" />
        {hover && <Img src={hover} sizes="(max-width: 640px) 50vw, 320px" alt="" className="card-img card-img-alt" />}
        {!product.available && <span className="tag">Sold out</span>}
      </Link>
      <div className="card-body">
        <p className="card-cat">{lens ? [product.brand, product.duration].filter(Boolean).join(" · ") : product.category}</p>
        <h3 className="card-name">
          <Link to={url}>{product.name}</Link>
        </h3>
        <p className="card-price">{formatPrice(product.price)}</p>
      </div>
      {lens ? (
        <Link to={url} className="btn btn-sm card-add" aria-label={`Choose power for ${product.name}`}>
          Choose power
        </Link>
      ) : (
      <button
        type="button"
        className={added ? "btn btn-sm card-add is-added" : "btn btn-sm card-add"}
        onClick={add}
        disabled={!product.available}
        aria-label={added ? `${product.name} added to cart` : `Add ${product.name} to cart`}
      >
        {added ? <Check size={15} aria-hidden="true" /> : <ShoppingBag size={15} aria-hidden="true" />}
        {added ? "Added" : "Add to cart"}
        <span className="visually-hidden" role="status">
          {added ? `${product.name} added to cart` : ""}
        </span>
      </button>
      )}
    </article>
  );
}
