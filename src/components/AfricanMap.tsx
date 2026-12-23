import React, { useEffect, useMemo, useState } from "react";
import { geoMercator, geoPath } from "d3-geo";
import { feature } from "topojson-client";
import type { Topology, GeometryCollection } from "topojson-specification";
import type { Feature, Geometry } from "geojson";
import { motion, AnimatePresence } from "motion/react";
import { MapPin } from "lucide-react";

const geoUrl =
  "https://cdn.jsdelivr.net/npm/world-atlas@2/countries-110m.json";

const MAP_WIDTH = 800;
const MAP_HEIGHT = 600;
const centerCoordinates: [number, number] = [20, 0];

interface RegionMarker {
  name: string;
  coordinates: [number, number];
  focus: string;
  color: string;
}

const regions: RegionMarker[] = [
  {
    name: "West Africa",
    coordinates: [-2.0, 12.0],
    focus: "Policy Labs & Diplomacy",
    color: "#cca568",
  },
  {
    name: "East Africa",
    coordinates: [35.0, 1.0],
    focus: "Digital Governance & Innovation",
    color: "#cca568",
  },
  {
    name: "Southern Africa",
    coordinates: [25.0, -25.0],
    focus: "Economic Policy & Market Systems",
    color: "#cca568",
  },
  {
    name: "North Africa",
    coordinates: [10.0, 30.0],
    focus: "Geopolitics & Cultural Integration",
    color: "#cca568",
  },
  {
    name: "Central Africa",
    coordinates: [20.0, -2.0],
    focus: "Resource Management & Sustainability",
    color: "#cca568",
  },
];

export default function AfricanMap() {
  const [activeRegion, setActiveRegion] = useState<RegionMarker | null>(null);
  const [geographies, setGeographies] = useState<Feature<Geometry>[]>([]);

  useEffect(() => {
    let cancelled = false;

    fetch(geoUrl)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((topology: Topology<{ countries: GeometryCollection }>) => {
        if (cancelled) return;
        const collection = feature(topology, topology.objects.countries);
        if (collection.type === "FeatureCollection") {
          setGeographies(collection.features);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          console.warn("Could not load map geometry:", err);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const { projection, pathGenerator } = useMemo(() => {
    const proj = geoMercator()
      .center(centerCoordinates)
      .scale(450)
      .translate([MAP_WIDTH / 2, MAP_HEIGHT / 2]);
    return {
      projection: proj,
      pathGenerator: geoPath().projection(proj),
    };
  }, []);

  return (
    <div className="relative w-full h-full min-h-[500px] flex items-center justify-center bg-[#050505] rounded-[32px] overflow-hidden border border-white/5">
      <div className="absolute inset-0 bg-[#cca568]/5 opacity-20 blur-[100px]" />

      {/* Tooltip Overlay */}
      <AnimatePresence>
        {activeRegion && (
          <motion.div
            initial={{ opacity: 0, y: 10, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.95 }}
            className="absolute top-8 left-8 z-20 bg-[#1a1a1a]/90 backdrop-blur-md p-6 rounded-2xl border border-[#cca568]/30 max-w-sm pointer-events-none shadow-[0_0_30px_rgba(204,165,104,0.15)]"
          >
            <div className="flex items-center gap-3 mb-2">
              <div className="w-2 h-2 rounded-full bg-[#cca568] animate-pulse" />
              <h4 className="text-[#cca568] font-bold text-lg">{activeRegion.name}</h4>
            </div>
            <p className="text-gray-300 text-sm">
              <span className="text-white/60 text-xs uppercase tracking-wider block mb-1">
                Key Focus
              </span>
              {activeRegion.focus}
            </p>
          </motion.div>
        )}
      </AnimatePresence>

      <svg
        viewBox={`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`}
        className="w-full h-full max-h-[600px]"
        role="img"
        aria-label="Regional map of Africa showing Golden Minds Africa hubs"
      >
        <g>
          {geographies.map((geo, idx) => {
            const d = pathGenerator(geo);
            if (!d) return null;
            return (
              <path
                key={String(geo.id ?? idx)}
                d={d}
                fill="#15151a"
                stroke="#2a2a35"
                strokeWidth={0.5}
                className="transition-colors duration-200 hover:fill-[#cca568]/10 outline-none"
              />
            );
          })}
        </g>

        <g>
          {regions.map((region) => {
            const projected = projection(region.coordinates);
            if (!projected) return null;
            const [x, y] = projected;
            return (
              <g
                key={region.name}
                transform={`translate(${x}, ${y})`}
                onMouseEnter={() => setActiveRegion(region)}
                onMouseLeave={() => setActiveRegion(null)}
                style={{ cursor: "pointer", outline: "none" }}
              >
                <motion.g
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  whileHover={{ scale: 1.3 }}
                  transition={{ type: "spring", stiffness: 300, damping: 20 }}
                >
                  <circle r={8} fill={region.color} opacity={0.3} />
                  <circle r={4} fill={region.color} />
                  <MapPin
                    x="-8"
                    y="-20"
                    size={16}
                    color={region.color}
                    strokeWidth={2.5}
                    className="filter drop-shadow-lg"
                  />
                </motion.g>
              </g>
            );
          })}
        </g>
      </svg>

      <div className="absolute bottom-6 right-6 flex flex-col gap-2 pointer-events-none">
        <div className="text-white/40 text-xs font-mono uppercase tracking-widest text-right">
          Continental Reach
        </div>
        <div className="w-16 h-[1px] bg-[#cca568]/30 self-end" />
      </div>
    </div>
  );
}
