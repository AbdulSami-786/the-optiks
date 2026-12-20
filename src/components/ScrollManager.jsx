import { useEffect, useRef } from "react";
import { useLocation, useNavigationType } from "react-router-dom";

export default function ScrollManager() {
  const { pathname, search, hash } = useLocation();
  const type = useNavigationType();
  const lastPath = useRef(null);
  useEffect(() => {
    const samePath = lastPath.current === pathname;
    lastPath.current = pathname;
    if (hash) {
      const el = document.getElementById(hash.slice(1));
      if (el) {
        setTimeout(() => el.scrollIntoView({ behavior: "smooth" }), 0);
        return;
      }
    }
    // Changing a filter must not throw the shopper back to the top
    if (samePath && type === "REPLACE") return;
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [pathname, search, hash, type]);
  return null;
}
