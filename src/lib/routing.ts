export interface RouteSegment {
  id: string;
  from: string;
  to: string;
  waypoints: [number, number][];
  distanceKm: number;
}

export const HUB_LAT_LNGS: Record<string, [number, number]> = {
  Delhi: [28.6139, 77.2090],
  Chandigarh: [30.7333, 76.7794],
  Mumbai: [19.0760, 72.8777],
  Pune: [18.5204, 73.8567],
  Bangalore: [12.9716, 77.5946],
  Chennai: [13.0827, 80.2707],
  Kolkata: [22.5726, 88.3639],
  Patna: [25.5941, 85.1376],
  Hyderabad: [17.3850, 78.4867],
  Warangal: [17.9689, 79.5941],
  Nagpur: [21.1458, 79.0882],
};

export const ROUTE_NETWORK: RouteSegment[] = [
  {
    id: "blr_maas",
    from: "Bangalore",
    to: "Chennai",
    distanceKm: 350,
    waypoints: [
      [12.9716, 77.5946], // Bangalore
      [12.8520, 78.5030],
      [12.9240, 79.3510],
      [13.0827, 80.2707], // Chennai
    ],
  },
  {
    id: "blr_hyd",
    from: "Bangalore",
    to: "Hyderabad",
    distanceKm: 570,
    waypoints: [
      [12.9716, 77.5946], // Bangalore
      [14.4010, 77.7020],
      [15.8030, 78.0540],
      [17.3850, 78.4867], // Hyderabad
    ],
  },
  {
    id: "hyd_wgl",
    from: "Hyderabad",
    to: "Warangal",
    distanceKm: 150,
    waypoints: [
      [17.3850, 78.4867], // Hyderabad
      [17.6540, 79.1020],
      [17.9689, 79.5941], // Warangal
    ],
  },
  {
    id: "hyd_ngp",
    from: "Hyderabad",
    to: "Nagpur",
    distanceKm: 500,
    waypoints: [
      [17.3850, 78.4867], // Hyderabad
      [18.7040, 78.8520],
      [20.0050, 79.0030],
      [21.1458, 79.0882], // Nagpur
    ],
  },
  {
    id: "ngp_del",
    from: "Nagpur",
    to: "Delhi",
    distanceKm: 1000,
    waypoints: [
      [21.1458, 79.0882], // Nagpur
      [23.1040, 78.4520],
      [25.4030, 78.6010],
      [27.2020, 78.0210],
      [28.6139, 77.2090], // Delhi
    ],
  },
  {
    id: "bom_pnq",
    from: "Mumbai",
    to: "Pune",
    distanceKm: 150,
    waypoints: [
      [19.0760, 72.8777], // Mumbai
      [18.7520, 73.4040],
      [18.5204, 73.8567], // Pune
    ],
  },
  {
    id: "del_ixc",
    from: "Delhi",
    to: "Chandigarh",
    distanceKm: 250,
    waypoints: [
      [28.6139, 77.2090], // Delhi
      [29.6010, 76.9820],
      [30.7333, 76.7794], // Chandigarh
    ],
  },
  {
    id: "del_pat",
    from: "Delhi",
    to: "Patna",
    distanceKm: 1000,
    waypoints: [
      [28.6139, 77.2090], // Delhi
      [27.1520, 79.0540],
      [26.4030, 81.3020],
      [25.8010, 83.5040],
      [25.5941, 85.1376], // Patna
    ],
  },
  {
    id: "pat_ccu",
    from: "Patna",
    to: "Kolkata",
    distanceKm: 580,
    waypoints: [
      [25.5941, 85.1376], // Patna
      [24.3020, 86.4030],
      [23.5010, 87.3020],
      [22.5726, 88.3639], // Kolkata
    ],
  },
  // Bridge corridors to guarantee full connectivity across West, South, East & North
  {
    id: "pnq_hyd",
    from: "Pune",
    to: "Hyderabad",
    distanceKm: 560,
    waypoints: [
      [18.5204, 73.8567], // Pune
      [17.7020, 75.3040],
      [17.3010, 76.9020],
      [17.3850, 78.4867], // Hyderabad
    ],
  },
  {
    id: "pnq_blr",
    from: "Pune",
    to: "Bangalore",
    distanceKm: 840,
    waypoints: [
      [18.5204, 73.8567], // Pune
      [16.8040, 74.4020],
      [15.3020, 75.6030],
      [14.0010, 76.5040],
      [12.9716, 77.5946], // Bangalore
    ],
  }
];

export interface TraversalSegment {
  segment: RouteSegment;
  reversed: boolean;
}

/**
 * Resolves the shortest path of segments connecting a source city and destination city.
 * Returns an array of TraversalSegment objects representing the path in order.
 */
export function resolveMultiLegRoute(from: string, to: string): TraversalSegment[] {
  if (from === to) return [];

  // Simple Breadth-First Search (BFS) to find shortest path in the segment graph
  const queue: { currentCity: string; path: RouteSegment[] }[] = [
    { currentCity: from, path: [] },
  ];
  const visited = new Set<string>([from]);

  let solvedSegments: RouteSegment[] | null = null;

  while (queue.length > 0) {
    const { currentCity, path } = queue.shift()!;

    if (currentCity === to) {
      solvedSegments = path;
      break;
    }

    const nextOptions = ROUTE_NETWORK.filter(
      (seg) => seg.from === currentCity || seg.to === currentCity
    );

    for (const seg of nextOptions) {
      const neighbor = seg.from === currentCity ? seg.to : seg.from;
      if (!visited.has(neighbor)) {
        visited.add(neighbor);
        queue.push({
          currentCity: neighbor,
          path: [...path, seg],
        });
      }
    }
  }

  if (!solvedSegments) return [];

  // Convert the segment list to an ordered list of traversal legs with correct direction
  let currentCity = from;
  const traversal: TraversalSegment[] = [];

  for (const seg of solvedSegments) {
    if (seg.from === currentCity) {
      traversal.push({ segment: seg, reversed: false });
      currentCity = seg.to;
    } else {
      traversal.push({ segment: seg, reversed: true });
      currentCity = seg.from;
    }
  }

  return traversal;
}

/**
 * Helper to interpolate between two coordinates
 */
function interpolateCoord(
  c1: [number, number],
  c2: [number, number],
  pct: number
): [number, number] {
  return [c1[0] + (c2[0] - c1[0]) * pct, c1[1] + (c2[1] - c1[1]) * pct];
}

/**
 * Computes the latitude & longitude for a truck along its route.
 * @param traversal Legs resolved for the trip
 * @param currentSegmentIndex Index of current segment (0 to length-1)
 * @param progressOnSegment Progress along the current segment (0 to 1)
 */
export function getPositionOnRoute(
  traversal: TraversalSegment[],
  currentSegmentIndex: number,
  progressOnSegment: number
): [number, number] {
  if (traversal.length === 0) return [20.5937, 78.9629]; // India center default

  // Guard index range
  const idx = Math.max(0, Math.min(traversal.length - 1, currentSegmentIndex));
  const { segment, reversed } = traversal[idx];
  
  // Get waypoints of this segment, respect reversed status
  const wps = reversed ? [...segment.waypoints].reverse() : segment.waypoints;
  if (wps.length === 0) return [20.5937, 78.9629];
  if (wps.length === 1) return wps[0];

  // Map progressOnSegment (0 to 1) to the sequence of waypoints in this segment
  const numSubSegments = wps.length - 1;
  const totalProg = progressOnSegment * numSubSegments;
  const wpIndex = Math.floor(totalProg);
  const subProg = totalProg - wpIndex;

  const startWp = wps[Math.min(wpIndex, numSubSegments)];
  const endWp = wps[Math.min(wpIndex + 1, numSubSegments)];

  return interpolateCoord(startWp, endWp, Math.max(0, Math.min(1, subProg)));
}

/**
 * Calculate deterministic progress and active segment details based on a trip ID and timeTicker
 */
export function getDeterministicRouteProgress(
  tripId: string,
  numSegments: number,
  timeTicker: number,
  isDispatched: boolean
) {
  if (numSegments <= 0) {
    return { currentSegmentIndex: 0, progressOnSegment: 0 };
  }

  // Hash seed for speed and offset variations
  const hashSeed = (tripId.charCodeAt(tripId.length - 1) || 5) % 10;

  if (isDispatched) {
    // Standard static starting position if only "Dispatched" and not fully en-route
    return { currentSegmentIndex: 0, progressOnSegment: 0.15 };
  }

  // Live moving en-route simulation
  const speedFactor = 0.003 + (hashSeed * 0.0008);
  const totalProgress = ((timeTicker * speedFactor) + (hashSeed * 0.13)) % 1.0;

  const scaledProgress = totalProgress * numSegments;
  const currentSegmentIndex = Math.floor(scaledProgress);
  const progressOnSegment = scaledProgress % 1.0;

  return { currentSegmentIndex, progressOnSegment };
}
