import React, { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useTheme } from "../context/ThemeContext";
import { 
  ROUTE_NETWORK, 
  HUB_LAT_LNGS, 
  resolveMultiLegRoute, 
  getPositionOnRoute, 
  getDeterministicRouteProgress 
} from "../lib/routing";

interface DBVehicle {
  registration_number: string;
  name: string;
  type: string;
  max_load_capacity: number;
  odometer: number;
  acquisition_cost: number;
  status: string;
}

interface DBTrip {
  id: string;
  source: string;
  destination: string;
  vehicle_id: string;
  driver_id: string;
  cargo_weight: number;
  planned_distance: number;
  revenue: number | null;
  fuel_consumed: number | null;
  odometer_end: number | null;
  status: string;
  dispatched_at: string | null;
  completed_at: string | null;
  vehicle_name?: string;
  vehicle_type?: string;
  driver_name?: string;
  driver_contact?: string;
}

interface LiveTrackingMapProps {
  vehicles: DBVehicle[];
  activeTrips: DBTrip[];
  selectedTrip: DBTrip | null;
  focusedVehicle: DBVehicle | null;
  onSelectTrip: (trip: DBTrip) => void;
  onSelectVehicle: (vehicle: DBVehicle) => void;
  onClearFocus?: () => void;
}

export default function LiveTrackingMap({
  vehicles,
  activeTrips,
  selectedTrip,
  focusedVehicle,
  onSelectTrip,
  onSelectVehicle,
  onClearFocus,
}: LiveTrackingMapProps) {
  const mapRef = useRef<HTMLDivElement | null>(null);
  const leafletMapInstanceRef = useRef<L.Map | null>(null);
  const { theme } = useTheme();
  const isLight = theme === "light";

  // Ticker for real-time truck transit interpolation
  const [timeTicker, setTimeTicker] = useState(0);

  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const polylinesLayerRef = useRef<L.LayerGroup | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const lastFlownTargetRef = useRef<string | null>(null);

  // Time ticker interval for smooth animation ticks
  useEffect(() => {
    const interval = setInterval(() => {
      setTimeTicker((prev) => prev + 1);
    }, 150);
    return () => clearInterval(interval);
  }, []);

  // Initialize Map Instance once over India
  useEffect(() => {
    if (!mapRef.current || leafletMapInstanceRef.current) return;

    const map = L.map(mapRef.current, {
      center: [20.5937, 78.9629],
      zoom: 5,
      zoomControl: true,
      attributionControl: false,
    });

    const tiles = L.tileLayer(
      isLight 
        ? "https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png"
        : "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png",
      {
        maxZoom: 18,
      }
    ).addTo(map);
    tileLayerRef.current = tiles;

    markersLayerRef.current = L.layerGroup().addTo(map);
    polylinesLayerRef.current = L.layerGroup().addTo(map);

    leafletMapInstanceRef.current = map;

    return () => {
      if (leafletMapInstanceRef.current) {
        leafletMapInstanceRef.current.remove();
        leafletMapInstanceRef.current = null;
      }
    };
  }, []);

  // Update map style filters for dark / light theme
  useEffect(() => {
    const mapContainer = mapRef.current;
    if (!mapContainer) return;

    if (isLight) {
      mapContainer.classList.remove("dark-theme-map");
    } else {
      mapContainer.classList.add("dark-theme-map");
    }

    if (tileLayerRef.current) {
      tileLayerRef.current.setUrl(
        isLight
          ? "https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png"
          : "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
      );
    }
  }, [isLight]);

  // Adjust map bounds when selectedTrip or focusedVehicle changes (runs only on selection changes to avoid locking zoom)
  useEffect(() => {
    const map = leafletMapInstanceRef.current;
    if (!map) return;

    let targetTrip = selectedTrip;
    if (!targetTrip && focusedVehicle) {
      targetTrip = activeTrips.find(
        (t) => t.vehicle_id === focusedVehicle.registration_number
      ) || null;
    }

    const targetKey = selectedTrip 
      ? `trip_${selectedTrip.id}` 
      : focusedVehicle 
        ? `vehicle_${focusedVehicle.registration_number}` 
        : "none";

    if (targetKey !== lastFlownTargetRef.current) {
      lastFlownTargetRef.current = targetKey;

      if (targetTrip) {
        const traversal = resolveMultiLegRoute(targetTrip.source, targetTrip.destination);
        if (traversal.length > 0) {
          const allWaypoints: L.LatLngExpression[] = [];
          traversal.forEach(({ segment, reversed }) => {
            const wps = reversed ? [...segment.waypoints].reverse() : segment.waypoints;
            wps.forEach(([lat, lng]) => allWaypoints.push([lat, lng]));
          });

          if (allWaypoints.length > 0) {
            const bounds = L.latLngBounds(allWaypoints);
            map.flyToBounds(bounds, {
              padding: [70, 70],
              duration: 0.8, // cinematic smooth zoom in
            });
          }
        }
      } else if (targetKey === "none") {
        map.setView([20.5937, 78.9629], 5);
      }
    }
  }, [focusedVehicle, selectedTrip]);

  // Main rendering loop for base network, active routes, and animating markers
  useEffect(() => {
    const map = leafletMapInstanceRef.current;
    const markersGroup = markersLayerRef.current;
    const polylinesGroup = polylinesLayerRef.current;

    if (!map || !markersGroup || !polylinesGroup) return;

    markersGroup.clearLayers();
    polylinesGroup.clearLayers();

    // 1. Permanently Draw Base Route Network
    ROUTE_NETWORK.forEach((segment) => {
      L.polyline(segment.waypoints, {
        color: isLight ? "#94a3b8" : "#334155",
        weight: 1.5,
        opacity: 0.4,
        dashArray: "3, 5",
        interactive: false,
      }).addTo(polylinesGroup);
    });

    // 2. Draw Hub Nodes on the network
    Object.entries(HUB_LAT_LNGS).forEach(([name, coords]) => {
      const isSelectedHub =
        selectedTrip?.source === name || 
        selectedTrip?.destination === name;

      const hubHtml = `
        <div class="flex items-center justify-center relative">
          ${
            isSelectedHub
              ? `<span class="absolute w-8 h-8 bg-amber-500/30 rounded-full animate-ping"></span>`
              : ""
          }
          <div class="w-4 h-4 rounded-full ${
            isSelectedHub
              ? "bg-amber-500 border-2 border-white shadow-[0_0_8px_rgba(245,158,11,0.6)]"
              : isLight
              ? "bg-slate-500 border border-white"
              : "bg-slate-700 border border-slate-900"
          } flex items-center justify-center">
            <span class="w-1.5 h-1.5 bg-white rounded-full"></span>
          </div>
          <div class="absolute top-5 left-1/2 -translate-x-1/2 whitespace-nowrap bg-zinc-950/80 border border-zinc-800 text-[9px] font-mono font-bold text-zinc-100 px-1 rounded shadow pointer-events-none">
            ${name}
          </div>
        </div>
      `;

      const icon = L.divIcon({
        html: hubHtml,
        className: "custom-hub-marker",
        iconSize: [24, 24],
        iconAnchor: [12, 12],
      });

      L.marker(coords, { icon }).addTo(markersGroup);
    });

    // 3. Draw Active Highlighting Routes and Animating Trucks
    activeTrips.forEach((trip) => {
      // Resolve multi-leg segments path
      const traversal = resolveMultiLegRoute(trip.source, trip.destination);
      if (traversal.length === 0) return;

      const { currentSegmentIndex, progressOnSegment } = getDeterministicRouteProgress(
        trip.id,
        traversal.length,
        timeTicker,
        trip.status === "Dispatched"
      );

      // Interpolate current coordinates
      const [truckLat, truckLng] = getPositionOnRoute(
        traversal,
        currentSegmentIndex,
        progressOnSegment
      );

      const isFocused =
        focusedVehicle?.registration_number === trip.vehicle_id ||
        selectedTrip?.id === trip.id;

      // Render highlight polylines for active segments
      traversal.forEach(({ segment }, idx) => {
        const isCurrentSegment = idx === currentSegmentIndex;
        
        const activePolyline = L.polyline(segment.waypoints, {
          color: isFocused ? "#F59E0B" : "#e0a82e", // Glow / highlight color
          weight: isFocused ? (isCurrentSegment ? 5.5 : 4) : 2.5,
          opacity: isFocused ? 0.95 : 0.65,
          className: isFocused 
            ? (isCurrentSegment ? "focused-route-line current-segment" : "focused-route-line")
            : "active-route-line",
        });

        activePolyline.on("click", () => {
          onSelectTrip(trip);
          const matchedVehicle = vehicles.find(
            (v) => v.registration_number === trip.vehicle_id
          );
          if (matchedVehicle) onSelectVehicle(matchedVehicle);
        });

        activePolyline.addTo(polylinesGroup);
      });

      // Render beautiful truck marker
      const truckHtml = `
        <div class="flex items-center justify-center relative cursor-pointer">
          ${
            isFocused
              ? `<span class="absolute w-12 h-12 bg-amber-500/20 rounded-full animate-pulse border border-amber-500/25"></span>`
              : ""
          }
          <div class="w-9 h-9 rounded-full ${
            isFocused
              ? "bg-amber-500 text-black border-2 border-zinc-950 shadow-[0_0_12px_#F59E0B]"
              : "bg-zinc-800 text-white border border-zinc-600 shadow-md"
          } flex items-center justify-center shadow-2xl transition-all duration-150 transform hover:scale-110">
            <svg class="w-4.5 h-4.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
              <path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C20.3 11 19 10 18 10h-2V6c0-1.1-.9-2-2-2H4c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h2"/>
              <circle cx="7" cy="17" r="2"/>
              <circle cx="17" cy="17" r="2"/>
            </svg>
          </div>
          ${
            isFocused
              ? `<div class="absolute -top-7 bg-amber-500 text-slate-950 text-[8px] font-mono font-black px-1.5 py-0.5 rounded shadow border border-amber-600 uppercase whitespace-nowrap z-[1000]">
                  ${trip.vehicle_name || "Active Cargo"}
                </div>`
              : ""
          }
        </div>
      `;

      const truckIcon = L.divIcon({
        html: truckHtml,
        className: "custom-truck-marker",
        iconSize: [36, 36],
        iconAnchor: [18, 18],
      });

      const marker = L.marker([truckLat, truckLng], { icon: truckIcon });

      marker.on("click", () => {
        onSelectTrip(trip);
        const matchedVehicle = vehicles.find(
          (v) => v.registration_number === trip.vehicle_id
        );
        if (matchedVehicle) onSelectVehicle(matchedVehicle);
      });

      marker.addTo(markersGroup);
    });
  }, [vehicles, activeTrips, selectedTrip, focusedVehicle, timeTicker, isLight]);

  return (
    <div className="relative w-full h-full min-h-[500px]">
      <div
        ref={mapRef}
        id="leaflet-dispatch-map"
        className="w-full h-full min-h-[500px] rounded-xl overflow-hidden shadow-inner border border-zinc-800/20"
      />

      {/* Floating Reset Zoom View */}
      {(focusedVehicle || selectedTrip) && (
        <button
          onClick={() => {
            if (onClearFocus) {
              onClearFocus();
            }
            const map = leafletMapInstanceRef.current;
            if (map) {
              map.flyTo([20.5937, 78.9629], 5, { duration: 0.8 });
            }
          }}
          className="absolute bottom-4 right-4 z-[1000] px-3 py-1.5 bg-zinc-950/90 hover:bg-zinc-900 border border-zinc-800 text-white text-[10px] font-mono font-bold uppercase rounded-lg shadow-lg flex items-center gap-1.5 transition-colors cursor-pointer"
        >
          <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 15L3 9m0 0l6-6M3 9h12a6 6 0 010 12h-3" />
          </svg>
          Reset View
        </button>
      )}

      {/* CSS custom animations for marching dash offsets */}
      <style>{`
        .dark-theme-map {
          background-color: #0d0d11 !important;
        }
        .leaflet-container {
          font-family: inherit;
        }
        @keyframes routeMarch {
          to { stroke-dashoffset: -20; }
        }
        .active-route-line {
          stroke-dasharray: 6, 6;
          animation: routeMarch 4s linear infinite;
        }
        .focused-route-line {
          stroke-dasharray: 8, 8;
          animation: routeMarch 2s linear infinite;
        }
        .focused-route-line.current-segment {
          filter: drop-shadow(0 0 3px #F59E0B);
          stroke-dasharray: 10, 6;
          animation: routeMarch 1.5s linear infinite;
        }
      `}</style>
    </div>
  );
}
