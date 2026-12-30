import { useId } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Bike, MapPin } from "lucide-react";

type RouteGroup = { vendorId: string; name: string; minutes: number };
const routes = ["M42 121 C80 100 72 55 130 65 S205 118 238 82 S280 42 314 42", "M42 48 C105 32 112 107 168 91 S242 43 314 42", "M42 86 C105 84 124 30 183 51 S241 105 314 42"];

export function DeliveryRouteMap({ groups, address, compact = false }: { groups: RouteGroup[]; address: string; compact?: boolean }) {
  const reduced = useReducedMotion();
  const id = useId().replaceAll(":", "");
  const min = Math.min(...groups.map((group) => group.minutes));
  const max = Math.max(...groups.map((group) => group.minutes)) + 10;
  return (
    <section className={`delivery-route-card ${compact ? "is-compact" : ""}`} aria-label="Estimated delivery route">
      <div className="route-map-art">
        <svg viewBox="0 0 360 160" role="img" aria-label={`Route from ${groups.map((group) => group.name).join(" and ")} to your delivery address`}>
          <motion.g className="route-map-blocks" initial={reduced ? false : { opacity: 0 }} whileInView={{ opacity: 1 }} viewport={{ once: true, amount: 0.3 }}>
            <rect x="8" y="8" width="74" height="34" rx="9" /><rect x="101" y="7" width="93" height="31" rx="9" /><rect x="214" y="8" width="56" height="29" rx="9" /><rect x="288" y="7" width="62" height="28" rx="9" />
            <rect x="9" y="60" width="67" height="35" rx="9" /><rect x="102" y="53" width="82" height="37" rx="9" /><rect x="221" y="57" width="116" height="30" rx="9" />
            <rect x="10" y="116" width="92" height="34" rx="9" /><rect x="126" y="113" width="77" height="37" rx="9" /><rect x="239" y="111" width="101" height="39" rx="9" />
          </motion.g>
          <motion.rect className="route-map-park" x="117" y="113" width="86" height="37" rx="10" initial={reduced ? false : { opacity: 0 }} whileInView={{ opacity: 1 }} viewport={{ once: true }} />
          {groups.map((group, index) => {
            const d = routes[index % routes.length]!;
            const pathId = `${id}-route-${index}`;
            const start = index === 0 ? { x: 42, y: 121 } : index === 1 ? { x: 42, y: 48 } : { x: 42, y: 86 };
            return <g key={group.vendorId}>
              <motion.path id={pathId} className="delivery-route-line" d={d} initial={reduced ? false : { pathLength: 0 }} whileInView={{ pathLength: 1 }} viewport={{ once: true, amount: 0.4 }} transition={{ duration: reduced ? 0 : 1.1, ease: "easeInOut", delay: index * 0.14 }} />
              <circle className="route-store-dot" cx={start.x} cy={start.y} r="14" /><text className="route-store-initial" x={start.x} y={start.y + 3} textAnchor="middle">{group.name.slice(0, 1)}</text>
              {!reduced && <circle className="route-moving-dot" r="4"><animateMotion dur={`${6 + index}s`} repeatCount="indefinite" begin={`${1.2 + index * 0.14}s`}><mpath href={`#${pathId}`} /></animateMotion></circle>}
            </g>;
          })}
          <circle className="route-home-pulse" cx="314" cy="42" r="14" /><circle className="route-home-pin" cx="314" cy="42" r="8" /><circle className="route-home-centre" cx="314" cy="42" r="3" />
        </svg>
      </div>
      <div className="route-map-caption">
        <div><strong>Estimated delivery {Number.isFinite(min) ? `${min}–${max}` : "25–35"} min</strong><span><MapPin size={12} />{address}</span>{groups.length > 1 && <small>From {groups.length} stores · {groups.length} deliveries</small>}</div>
        <span className="gebeta-delivery-chip"><Bike size={14} />Delivered by Gebeta</span>
      </div>
    </section>
  );
}
