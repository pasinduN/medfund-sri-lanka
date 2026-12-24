import { useEffect } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

// ?focus=xyz in the address scrolls to the element with data-focus="xyz" and lights it up.
// Notifications use this to open the exact card they are about.
export function useFocusCard(ready = true) {
  const focus = useSearchParams().get("focus");
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!ready || !focus) return;
    let tries = 0;
    let timer;
    const find = () => {
      const key = CSS.escape(focus);
      const card = document.querySelector(`[data-focus="${key}"], [data-focus-name="${key}"]`);
      if (!card) {
        // saved data can appear a moment after the page; give up after about a second
        if (++tries < 10) timer = setTimeout(find, 100);
        return;
      }
      card.scrollIntoView({ behavior: "smooth", block: "center" });
      card.classList.remove("focus-flash");
      void card.offsetWidth; // restart the animation if the same card is opened twice
      card.classList.add("focus-flash");
      setTimeout(() => card.classList.remove("focus-flash"), 3300);
      // drop ?focus= so opening the same notification again works too
      const rest = new URLSearchParams(window.location.search);
      rest.delete("focus");
      router.replace(rest.size ? `${pathname}?${rest}` : pathname, { scroll: false });
    };
    find();
    return () => clearTimeout(timer);
  }, [ready, focus, router, pathname]);
}
