import { FuturisticGraphRenderer } from "./astra-graph/graph/renderer";
import { GRAPH_THEMES, hashString } from "./astra-graph/graph/themes";
import { DEFAULT_SETTINGS } from "./astra-graph/settings";
import type { CameraState, GraphData, GraphEdge, GraphNode, ThemePalette } from "./astra-graph/types";
import { vaultNodeColor } from "../../extension/vault-palette.js";

type Tone = number | "isolated";
type Point = { x: number; y: number };
type Point3D = Point & { z: number };
type Position = Point & { tone: Tone; degree: number; heat: number };
type Links = ReadonlyMap<string, ReadonlySet<string>>;

interface VaultGraph {
  notes: ReadonlyArray<{ path: string; title: string }>;
  positions: ReadonlyMap<string, Position>;
  edges?: ReadonlyArray<{ from: string; to: string; mutual: boolean }>;
  incoming: Links;
  outgoing: Links;
}

interface Frame {
  width: number;
  height: number;
  density: number;
  zoom: number;
  center: Point & { z?: number };
  orbit: { yaw: number; pitch: number } | null;
  globeProgress?: number;
  denseOrbit?: boolean;
  visible: ReadonlySet<string>;
  selection: string | null;
  highlight: string | null;
  dark: boolean;
  pulseProgress?: number | null;
  palette?: Partial<Pick<ThemePalette, "bgTop" | "bgBottom" | "bgRadial" | "nodeActive" |
    "nodeIncoming" | "nodeUnresolved" | "linkHighlight" | "pulseColor">>;
}

const darkTheme: ThemePalette = {
  ...GRAPH_THEMES["quantum-cyan"],
  bgTop: "#151f2c",
  bgBottom: "#141925",
  bgRadial: "#5e85ba20",
  gridColor: "#516e9054",
  nodeActive: "#a6caff",
  nodeIncoming: "#79cdba",
  nodeUnresolved: "#a0afc2",
  linkHighlight: "#7cb7f1",
  pulseColor: "#e2eeff",
};

const lightTheme: ThemePalette = {
  ...darkTheme,
  isLight: true,
  bgTop: "#f9fafc",
  bgBottom: "#edf2f6",
  bgRadial: "#ffffffa0",
  gridColor: "#7992a62b",
  nodeActive: "#2461aa",
  nodeIncoming: "#1c7969",
  nodeUnresolved: "#52697d",
  linkHighlight: "#295a9b",
  pulseColor: "#27558a",
};

export function criarRenderizadorAstra({ notes, positions, edges, incoming, outgoing }: VaultGraph) {
  const renderer = new FuturisticGraphRenderer();
  const radius = Math.max(144, Math.min(1600, 45 * Math.sqrt(notes.length)));
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  const globe = new Map(notes.map(({ path }, index) => {
    const { degree, heat } = positions.get(path)!;
    // Spread directions over the whole sphere. Heat controls distance from the core.
    const y = 1 - 2 * (index + 0.5) / notes.length;
    const ring = Math.sqrt(1 - y * y);
    const angle = index * goldenAngle + 0.7;
    const variation = (hashString(path) % 101) / 100;
    const distance = radius * (degree ? 0.07 + 0.73 * (1 - heat) + 0.12 * variation : 0.93 + 0.07 * variation);
    const point: Point3D = { x: Math.cos(angle) * ring * distance, y: y * distance, z: Math.sin(angle) * ring * distance };
    return [path, point] as const;
  }));
  let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity;
  for (const { x, y } of positions.values()) {
    left = Math.min(left, x);
    right = Math.max(right, x);
    top = Math.min(top, y);
    bottom = Math.max(bottom, y);
  }
  const planeScale = radius / Math.max(1, Math.hypot(right - left, bottom - top) / 2);
  const plane = new Map(notes.map(({ path }) => {
    const { x, y } = positions.get(path)!;
    return [path, { x: (x - (left + right) / 2) * planeScale, y: (y - (top + bottom) / 2) * planeScale }] as const;
  }));
  const nodes = notes.map(({ path, title }): GraphNode => {
    const position = positions.get(path)!;
    const inDegree = incoming.get(path)?.size ?? 0;
    const outDegree = outgoing.get(path)?.size ?? 0;
    return {
      id: path, label: title, path, folder: path.slice(0, Math.max(0, path.lastIndexOf("/"))),
      kind: "note", shape: "orb", file: null,
      ctime: 0, mtime: 0, size: 0, centrality: 0, tags: [], primaryTag: null, clusterId: null,
      color: vaultNodeColor(position.tone, position.heat, false), degree: position.degree, inDegree, outDegree,
      radius: Math.min(28, 9 + 4.8 * Math.log2(1 + inDegree)) / 2,
      x: position.x, y: position.y, z: 0,
      vx: 0, vy: 0, vz: 0, pinned: false, isActive: false, matchesSearch: true,
    };
  });
  const nodeMap = new Map(nodes.map((node) => [node.id, node]));
  function displayLinks({ from, to, mutual }: { from: string; to: string; mutual: boolean }): GraphEdge[] {
    const source = nodeMap.get(from);
    const target = nodeMap.get(to);
    if (!source || !target) return [];
    const id = JSON.stringify([from, to]);
    const forward: GraphEdge = {
      id, sourceId: from, targetId: to, source, target, kind: "resolved", weight: 1,
      curveOffset: mutual ? 0.45 : hashString(id) % 2 === 0 ? 1 : -1,
      phase: 0, bidirectional: mutual,
    };
    return mutual ? [forward, {
      ...forward, id: JSON.stringify([to, from]), sourceId: to, targetId: from,
      source: target, target: source,
    }] : [forward];
  }
  const linksByNote = new Map<string, GraphEdge[]>();
  if (edges) {
    for (const { id } of nodes) linksByNote.set(id, []);
    for (const edge of edges.flatMap(displayLinks)) {
      linksByNote.get(edge.sourceId)?.push(edge);
      linksByNote.get(edge.targetId)?.push(edge);
    }
  }
  function focusedLinks(path: string, visible: ReadonlySet<string>) {
    if (edges) return (linksByNote.get(path) ?? []).filter(({ sourceId, targetId }) =>
      visible.has(sourceId) && visible.has(targetId));

    // Very large maps need only the incident links of the active node.
    // The side panel still uses the full, unabridged link index.
    const links: GraphEdge[] = [];
    const destinations = outgoing.get(path);
    for (const to of destinations ?? []) {
      if (to === path || !visible.has(to)) continue;
      links.push(...displayLinks({ from: path, to, mutual: incoming.get(path)?.has(to) === true }));
      if (links.length >= 128) return links;
    }
    for (const from of incoming.get(path) ?? []) {
      if (from === path || destinations?.has(from) || !visible.has(from)) continue;
      links.push(...displayLinks({ from, to: path, mutual: false }));
      if (links.length >= 128) break;
    }
    return links;
  }

  const data: GraphData = { nodes: [], edges: [], nodeMap, clusters: [], activeFilePath: null };
  let lastVisible: ReadonlySet<string> | undefined;
  let lastDark: boolean | undefined;
  let lastUnresolvedColor: string | undefined;
  let lastFocus: string | null | undefined;
  let lastActive: string | null = null;
  let is3d = false;
  let lastProgress = 0;

  function positionNodes(progress: number) {
    for (const node of nodes) {
      if (progress === 0) {
        const position = positions.get(node.id)!;
        node.x = position.x;
        node.y = position.y;
        node.z = 0;
      } else {
        const start = plane.get(node.id)!;
        const end = globe.get(node.id)!;
        node.x = start.x + (end.x - start.x) * progress;
        node.y = start.y + (end.y - start.y) * progress;
        node.z = end.z * progress;
      }
    }
  }

  function desenhar(context: CanvasRenderingContext2D, frame: Frame) {
    const { width, height, density, orbit, center, zoom, dark, visible, selection, highlight,
      globeProgress = 1, denseOrbit = false, palette, pulseProgress = null } = frame;
    const theme = { ...(dark ? darkTheme : lightTheme), ...palette };

    const visibilityChanged = visible !== lastVisible;
    if (visibilityChanged || dark !== lastDark || theme.nodeUnresolved !== lastUnresolvedColor) {
      lastVisible = visible;
      lastDark = dark;
      lastUnresolvedColor = theme.nodeUnresolved;
      data.nodes = nodes.filter((node) => visible.has(node.id));
      for (const node of data.nodes) {
        const { tone, heat } = positions.get(node.id)!;
        node.color = tone === "isolated" ? theme.nodeUnresolved :
          vaultNodeColor(tone, heat, dark);
      }
    }
    const activePath = selection !== null && visible.has(selection) ? selection : null;
    const focusPath = highlight !== null && visible.has(highlight) ? highlight : activePath;
    if (visibilityChanged || focusPath !== lastFocus) {
      data.edges = focusPath === null ? [] : focusedLinks(focusPath, visible);
      lastFocus = focusPath;
    }
    if (activePath !== lastActive) {
      if (lastActive !== null) nodeMap.get(lastActive)!.isActive = false;
      if (activePath !== null) nodeMap.get(activePath)!.isActive = true;
      lastActive = activePath;
    }
    data.activeFilePath = activePath;

    is3d = orbit !== null;
    const spatialProgress = is3d ? Math.max(0.001, globeProgress) : 0;
    if (spatialProgress !== lastProgress) {
      positionNodes(spatialProgress);
      lastProgress = spatialProgress;
    }
    const fov3d = Math.max(720, Math.max(width, height) * 1.35, radius * 2);
    const distance = fov3d / zoom;
    const camera: CameraState = {
      panX: center.x, panY: center.y, zoom, targetPanX: center.x, targetPanY: center.y, targetZoom: zoom,
      yaw: orbit?.yaw ?? 0, pitch: orbit?.pitch ?? 0, distance, targetDistance: distance,
      targetX: center.x, targetY: center.y, targetZ: center.z ?? 0,
      goalTargetX: center.x, goalTargetY: center.y, goalTargetZ: center.z ?? 0,
      vyaw: 0, vpitch: 0, vdistance: 0,
    };
    const progress = pulseProgress === null ? undefined : Math.max(0, Math.min(1, pulseProgress));
    const settings = {
      ...DEFAULT_SETTINGS, fov3d, depthFog3d: 0.47, glowIntensity: focusPath === null ? 0 : dark ? 0.68 : 0.38,
      linkOpacity: dark ? 0.46 : 0.43, arrowSize: 0.85,
      showArrows: focusPath !== null && (!denseOrbit || data.edges.length <= 96),
      showStarfield: false, showMinimapGrid: false, showClusterNebulae: false,
      showClusterLabels: false, showHubRings: false,
      twoHopHover: false, animatePulses: activePath !== null && progress !== undefined && (!denseOrbit || data.edges.length <= 48),
    };
    context.lineCap = "round";
    renderer.render(context, data, camera, settings, theme, {
      width, height, dpr: density, is3d, timeMs: 0,
      selectedNodeId: activePath, hoveredNodeId: focusPath, hoveredClusterTag: null,
      pathStartNodeId: null, pathNodeIds: null, pathEdgeIds: null, showLabels: false,
      linkPulseProgress: progress, globe: is3d ? { radius, opacity: globeProgress } : undefined, denseOrbit,
      coalesceSmallNodes: !edges,
    });
  }

  function projetar(path: string) {
    return renderer.getProjectedNode(path);
  }

  const localizar = (x: number, y: number, minimum: number) => renderer.closestNode(x, y, minimum);
  return { desenhar, projetar, localizar, raioGlobo: radius, posicaoNoGlobo: (path: string) => globe.get(path) };
}
