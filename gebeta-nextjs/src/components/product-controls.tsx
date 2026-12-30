import { useEffect, useRef, useState} from "react";

import { motion} from "framer-motion";
import { Minus, Plus} from "lucide-react";
import { type Product } from "@/lib/catalog";
import { changeQuantity} from "@/lib/juices";











export function useAnimatedNumber(value: number, reduced: boolean) {
  const [display, setDisplay] = useState(value);
  const previous = useRef(value);

  useEffect(() => {
    if (reduced) {
      setDisplay(value);
      previous.current = value;
      return;
    }
    const from = previous.current;
    const start = performance.now();
    let frame = 0;
    const tick = (time: number) => {
      const progress = Math.min(1, (time - start) / 280);
      setDisplay(Math.round(from + (value - from) * (1 - Math.pow(1 - progress, 3))));
      if (progress < 1) frame = requestAnimationFrame(tick);
      else previous.current = value;
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value, reduced]);

  return display;
}

export function QuantitySelector({ quantity, setQuantity }: { quantity: number; setQuantity: (quantity: number) => void }) {
  return (
    <div className="product-options-v3">
      <div className="quantity-row-v3">
        <span>
          <strong>Quantity</strong>
          <small>Up to 20 per item</small>
        </span>
        <div className="quantity-v3">
          <button aria-label="Decrease quantity" disabled={quantity === 1} onClick={() => setQuantity(changeQuantity(quantity, -1))}>
            <Minus size={15} />
          </button>
          <motion.strong key={quantity} initial={{ scale: 0.75 }} animate={{ scale: 1 }} aria-live="polite">
            {quantity}
          </motion.strong>
          <button aria-label="Increase quantity" disabled={quantity === 20} onClick={() => setQuantity(changeQuantity(quantity, 1))}>
            <Plus size={15} />
          </button>
        </div>
      </div>
    </div>
  );
}

export function FamilySwitcher({
  className,
  family,
  familyIndex,
  currentId,
  familyName,
  onChoose,
}: {
  className: string;
  family: Product[];
  familyIndex: number;
  currentId: string;
  familyName: string;
  onChoose: (product: Product, direction: number) => void | Promise<void>;
}) {
  return (
    <div className={`family-switcher ${className}`}>
      <div className="family-counter">
        {String(familyIndex + 1).padStart(2, "0")} / {String(family.length).padStart(2, "0")}
        <span> · {familyName}</span>
      </div>
      <div className="family-thumbnails" aria-label={`${familyName} products`}>
        {family.map((item, index) => (
          <button
            key={item.id}
            className={item.id === currentId ? "active" : ""}
            aria-label={`Show ${item.name}`}
            aria-pressed={item.id === currentId}
            onClick={() => onChoose(item, index > familyIndex ? 1 : -1)}
          >
            {item.id === currentId && <motion.span className="family-thumb-highlight" layoutId={`${className}-active`} />}
            <img src={item.image} alt="" width={72} height={72} loading="lazy" />
            <span>{item.short}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

// Tena's sequence: the old product leaves quickly, and the next one springs in the same frame.
