import { useEffect, useState } from "react";
import manifest from "../data/imageManifest.json";

const PLACEHOLDER_IMG = "/images/placeholder.svg";

// Lazy image. With `sizes` it serves the small WebP versions made by
// scripts/optimize-images.mjs, otherwise the original file, otherwise a neutral placeholder.
export default function Img({ src, alt, priority = false, className = "", sizes, ...rest }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [src]);
  const info = failed || !sizes ? null : manifest[src];
  return (
    <img
      {...(info && {
        srcSet: info.variants.map(([file, width]) => `${encodeURI(file)} ${width}w`).join(", "),
        sizes,
        width: info.width,
        height: info.height,
      })}
      src={failed ? PLACEHOLDER_IMG : src}
      alt={alt}
      loading={priority ? "eager" : "lazy"}
      fetchpriority={priority ? "high" : undefined}
      decoding="async"
      onError={() => setFailed(true)}
      className={className}
      {...rest}
    />
  );
}
