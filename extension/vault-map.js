import { forceCollide, forceLink, forceManyBody, forceSimulation, forceX, forceY } from "./vendor/vault-layout.js";
import { criarRenderizadorAstra } from "./vendor/astra-map.js";
import { vaultNodeColor } from "./vault-palette.js";
import { t } from "./i18n.js";

const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));
const DEFAULT_ORBIT = { yaw: -0.42, pitch: 0.36 };
const DEFAULT_CENTER = { x: 0, y: 0, z: 0 };
const PULSE_DURATION = 780;
const GLOBE_TRANSITION = 540;
const DENSE_ORBIT_THRESHOLD = 180;
const DENSE_LABEL_LIMIT = 12;
const LARGE_MAP_THRESHOLD = 1800;
const pathOrder = new Intl.Collator("pt-BR");
const ARROW_OFFSETS = new Map([
  ["ArrowLeft", [-48, 0]], ["ArrowRight", [48, 0]],
  ["ArrowUp", [0, -48]], ["ArrowDown", [0, 48]],
]);

function spreadComponent(points, neighbors, totalNotes) {
  // Settle once so selection, filtering and returning from a note keep the same layout.
  if (points.size < 3 || points.size > 750 || totalNotes >= LARGE_MAP_THRESHOLD) return points;
  const nodes = [...points].map(([id, position]) => ({ id, ...position }));
  const links = nodes.flatMap(({ id }) =>
    [...neighbors.get(id)].filter((target) => id < target).map((target) => ({ source: id, target })));
  if (links.length > 7500) return points;
  forceSimulation(nodes).stop()
    .force("links", forceLink(links).id((node) => node.id).distance(150).strength(0.3))
    .force("charge", forceManyBody().strength(-200))
    .force("spacing", forceCollide(points.size <= 12 ? 61 : 36))
    .force("x", forceX(0).strength(0.023))
    .force("y", forceY(0).strength(0.023))
    .tick(totalNotes >= 900 || points.size >= 240 ? 24 :
      totalNotes >= 300 || points.size >= 100 ? 42 : 96);
  return new Map(nodes.map(({ id, x, y }) => [id, { x, y }]));
}

function groupBounds(points, tone) {
  let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity;
  for (const { x, y } of points.values()) {
    left = Math.min(left, x);
    right = Math.max(right, x);
    top = Math.min(top, y);
    bottom = Math.max(bottom, y);
  }
  return { points, tone, left, top, width: right - left + 128, height: bottom - top + 128 };
}

function layoutNotes(notes, outgoing, incoming) {
  const paths = new Set(notes.map(({ path }) => path));
  const neighbors = new Map(notes.map(({ path }) => [
    path,
    new Set([...(outgoing.get(path) || []), ...(incoming.get(path) || [])]
      .filter((other) => other !== path && paths.has(other))),
  ]));
  let minLinks = Infinity, maxLinks = 0;
  for (const { size } of neighbors.values()) {
    if (size > 0) minLinks = Math.min(minLinks, size);
    maxLinks = Math.max(maxLinks, size);
  }
  const hubFirst = [...paths].sort((a, b) =>
    (incoming.get(b)?.size || 0) - (incoming.get(a)?.size || 0) ||
    neighbors.get(b).size - neighbors.get(a).size ||
    pathOrder.compare(a, b));
  const seen = new Set();
  const isolated = [];
  const groups = [];
  for (const hub of hubFirst) {
    if (seen.has(hub)) continue;
    if (!neighbors.get(hub).size) {
      isolated.push(hub);
      continue;
    }
    const queue = [hub];
    const depths = new Map([[hub, 0]]);
    const levels = [];
    seen.add(hub);
    for (let i = 0; i < queue.length; i++) {
      const path = queue[i];
      const depth = depths.get(path);
      (levels[depth] ??= []).push(path);
      for (const next of neighbors.get(path)) {
        if (seen.has(next)) continue;
        seen.add(next);
        depths.set(next, depth + 1);
        queue.push(next);
      }
    }
    let radius = 0;
    const points = new Map([[hub, { x: 0, y: 0 }]]);
    for (let depth = 1; depth < levels.length; depth++) {
      const layer = levels[depth];
      radius = Math.max(radius + 105, layer.length * 61 / (2 * Math.PI));
      layer.forEach((path, i) => {
        const angle = depth * GOLDEN_ANGLE + 2 * Math.PI * i / layer.length;
        points.set(path, { x: Math.cos(angle) * radius, y: Math.sin(angle) * radius });
      });
    }
    groups.push(groupBounds(spreadComponent(points, neighbors, paths.size), groups.length % 4));
  }
  if (isolated.length) {
    const columns = Math.ceil(Math.sqrt(isolated.length * 1.25));
    const points = new Map(isolated.map((path, i) => [
      path, { x: (i % columns) * 94, y: Math.floor(i / columns) * 94 },
    ]));
    groups.push(groupBounds(points, "isolated"));
  }
  groups.sort((a, b) => b.height - a.height);
  const area = groups.reduce((sum, group) => sum + group.width * group.height, 0);
  const rowWidth = Math.sqrt(area * 1.45);
  let x = 0, y = 0, height = 0;
  const positions = new Map();
  for (const group of groups) {
    if (x && x + group.width > rowWidth) {
      x = 0;
      y += height;
      height = 0;
    }
    for (const [path, point] of group.points) {
      const degree = neighbors.get(path).size;
      positions.set(path, {
        x: x + point.x - group.left + 64,
        y: y + point.y - group.top + 64,
        tone: group.tone,
        degree,
        heat: degree > 0 && maxLinks > minLinks ? (degree - minLinks) / (maxLinks - minLinks) : 0,
      });
    }
    x += group.width;
    height = Math.max(height, group.height);
  }
  return positions;
}

export function montarMapa(container, { notes, outgoing, incoming, onSelect, onOpen }) {
  const controller = new AbortController();
  const positions = layoutNotes(notes, outgoing, incoming);
  const controls = document.createElement("div");
  const viewport = document.createElement("div");
  const canvas = document.createElement("canvas");
  const camera = document.createElement("div");
  const context = canvas.getContext("2d");
  viewport.className = "vault-map__viewport";
  viewport.tabIndex = 0;
  viewport.setAttribute("role", "group");
  canvas.setAttribute("aria-hidden", "true");
  camera.className = "vault-map__camera";
  controls.className = "vault-map__controls";
  viewport.append(canvas, camera);
  container.classList.add("vault-map");
  container.replaceChildren(viewport, controls);

  function listen(target, event, callback, options) {
    target.addEventListener(event, callback, { ...options, signal: controller.signal });
  }
  function control(label, symbol, action) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = symbol;
    button.title = label;
    button.setAttribute("aria-label", label);
    listen(button, "click", action);
    controls.append(button);
  }
  control(t("vaultZoomOut"), "−", () => zoomButton(1 / 1.3));
  control(t("vaultZoomFit"), "⌖", () => fit(true));
  control(t("vaultZoomIn"), "+", () => zoomButton(1.3));

  const buttons = new Map();
  const buttonPaths = new WeakMap();
  const labels = new Map();
  const denseOrbit = notes.length >= DENSE_ORBIT_THRESHOLD;
  const largeMap = notes.length >= LARGE_MAP_THRESHOLD;
  const noteTitles = new Map(notes.map(({ path, title }) => [path, title]));
  const anchored = new Set();
  function markerFor(path) {
    if (buttons.has(path)) return buttons.get(path);
    const title = noteTitles.get(path);
    const position = positions.get(path);
    const button = document.createElement("button");
    const dot = document.createElement("span");
    const label = document.createElement("span");
    const backlinks = incoming.get(path)?.size || 0;
    button.type = "button";
    button.className = "vault-map__node";
    button.tabIndex = -1;
    button.dataset.tone = position.tone;
    button.setAttribute("aria-pressed", String(path === selection));
    button.setAttribute("aria-label", title);
    button.setAttribute("aria-description", position.degree === 1 ? t("vaultOneConnection") : t("vaultManyConnections", position.degree));
    const light = vaultNodeColor(position.tone, position.heat, false);
    const dark = vaultNodeColor(position.tone, position.heat, true);
    button.style.setProperty("--map-node", `light-dark(${light}, ${dark})`);
    button.style.left = `${position.x}px`;
    button.style.top = `${position.y}px`;
    button.style.setProperty("--node-size", `${Math.min(28, 9 + 4.8 * Math.log2(1 + backlinks))}px`);
    dot.className = "vault-map__dot";
    label.className = "vault-map__label";
    label.setAttribute("aria-hidden", "true");
    label.textContent = title;
    button.append(dot, label);
    camera.append(button);
    buttons.set(path, button);
    buttonPaths.set(button, path);
    labels.set(path, label);
    return button;
  }
  const edges = largeMap ? undefined : [];
  if (edges) for (const { path } of notes) {
    for (const to of outgoing.get(path) || []) {
      if (to === path || !positions.has(to)) continue;
      const mutual = outgoing.get(to)?.has(path) === true;
      if (to < path && mutual) continue;
      edges.push({ from: path, to, mutual });
    }
  }

  const astra = criarRenderizadorAstra({ notes, positions, edges, incoming, outgoing });
  let width = 0, height = 0, zoom = 1;
  let center = DEFAULT_CENTER;
  let projection = "2d", orbit = { ...DEFAULT_ORBIT };
  const views = new Map();
  let visible = new Set(positions.keys());
  let selection = null, focusPath = null, clickAnchor, highlightedAt = 0;
  let hoveredPath = null, keyboardPath = null, highlightedPath = null, openedByClick = null;
  let highlightedNeighbors = new Set();
  let highlightedProjection;
  let fitPending = true, frame = 0, animation = 0, suppressClickUntil = 0, renderedProjection;
  let lastX, lastY, lastZoom;
  let globeEnteredAt = null, orbitImpulse = null, orbitDriftAt = null;
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const pointers = new Map();
  const touches = new Map();
  const useTouchEvents = typeof TouchEvent === "function";
  let trackpadGesture = null, pinching = false;
  let dragging = false;

  if (!largeMap) for (const { path } of notes) markerFor(path);

  function hasDenseMarkers() {
    return largeMap || (denseOrbit && projection === "3d");
  }

  function markerPath(target) {
    return buttonPaths.get(target?.closest?.(".vault-map__node"));
  }

  listen(camera, "pointerover", (event) => {
    const path = markerPath(event.target);
    if (path !== undefined && event.pointerType === "mouse" && !dragging && hoveredPath !== path) previewWithPointer(path);
  });
  listen(camera, "pointerout", (event) => {
    const path = markerPath(event.target);
    if (hoveredPath === path && path !== markerPath(event.relatedTarget)) previewWithPointer(null);
  });
  listen(camera, "focus", (event) => {
    const path = markerPath(event.target);
    if (path === undefined) return;
    setFocusPath(path);
    if (event.target.matches(":focus-visible")) {
      keyboardPath = path;
      previewWithPointer(null);
    }
  }, { capture: true });
  listen(camera, "blur", (event) => {
    if (keyboardPath !== markerPath(event.target)) return;
    keyboardPath = null;
    updateHighlights();
  }, { capture: true });

  function describeProjection() {
    container.dataset.projection = projection;
    container.toggleAttribute("data-dense-orbit", hasDenseMarkers());
    viewport.setAttribute("aria-label", t(projection === "3d" ? "vaultMap3dHelp" : "vaultMap2dHelp"));
  }

  function setProjection(mode) {
    if (mode === projection || (mode !== "2d" && mode !== "3d")) return;
    cancelAnimationFrame(animation);
    stopOrbitDrift();
    clickAnchor = null;
    if (!fitPending) views.set(projection, { center, zoom, orbit });
    const previousView = views.get(mode);
    projection = mode;
    for (const path of anchored) buttons.get(path).classList.remove("vault-map__node--anchored");
    anchored.clear();
    updateHighlights();
    globeEnteredAt = mode === "3d" && canAnimate() ? performance.now() : null;
    if (previousView) ({ center, zoom, orbit } = previousView);
    else fit();
    describeProjection();
    drawSoon();
  }

  function updateHighlights() {
    const next = [hoveredPath, keyboardPath, selection].find((path) => visible.has(path)) ?? null;
    if (next !== highlightedPath || projection !== highlightedProjection) {
      buttons.get(highlightedPath)?.classList.remove("vault-map__node--highlighted");
      const neighbors = new Set();
      if (next !== null) {
        const limit = hasDenseMarkers() ? DENSE_LABEL_LIMIT : Infinity;
        for (const links of [incoming.get(next), outgoing.get(next)]) {
          for (const path of links || []) {
            if (path !== next && visible.has(path)) neighbors.add(path);
            if (neighbors.size >= limit) break;
          }
          if (neighbors.size >= limit) break;
        }
      }
      for (const path of highlightedNeighbors) {
        if (!neighbors.has(path)) buttons.get(path)?.classList.remove("vault-map__node--related");
      }
      for (const path of neighbors) {
        if (!highlightedNeighbors.has(path)) buttons.get(path)?.classList.add("vault-map__node--related");
      }
      buttons.get(next)?.classList.add("vault-map__node--highlighted");
      highlightedPath = next;
      highlightedNeighbors = neighbors;
      highlightedProjection = projection;
    }
    drawSoon();
  }
  function previewWithPointer(path) {
    hoveredPath = path;
    updateHighlights();
  }
  function activateNote(path, event) {
    if (dragging || trackpadGesture || performance.now() < suppressClickUntil || event.detail > 2) return;
    if (path === selection) {
      if (event.detail === 2 && openedByClick === path) return;
      openedByClick = path;
      onOpen(path);
      return;
    }
    if (event.detail > 1) return;
    if (event.detail > 0) {
      clickAnchor = {
        until: performance.now() + 480,
        ...coordinates(event), width, height, center,
        scale: projection === "3d" ? astra.projetar(path)?.scale ?? zoom : zoom,
      };
    }
    select(path);
    onSelect(path);
  }
  function select(path) {
    const next = positions.has(path) ? path : null;
    if (next === selection) return;
    highlightedAt = performance.now();
    openedByClick = null;
    buttons.get(selection)?.setAttribute("aria-pressed", "false");
    selection = next;
    buttons.get(selection)?.setAttribute("aria-pressed", "true");
    if (visible.has(selection)) setFocusPath(selection);
    updateHighlights();
  }
  listen(viewport, "click", (event) => {
    const marker = markerPath(event.target);
    if (marker !== undefined) {
      activateNote(marker, event);
      return;
    }
    if (dragging || trackpadGesture || performance.now() < suppressClickUntil) return;
    if (hasDenseMarkers() && event.detail > 0) {
      const { x, y } = coordinates(event);
      const path = astra.localizar(x, y, event.pointerType === "touch" ? 17 : 9);
      if (path !== null) {
        activateNote(path, event);
        return;
      }
    }
    if (selection !== null) clearSelection();
  });
  function clearSelection() {
    clickAnchor = null;
    hoveredPath = keyboardPath = null;
    onSelect(null);
    viewport.focus({ preventScroll: true });
  }
  function setFocusPath(path) {
    if (focusPath !== null && buttons.has(focusPath)) buttons.get(focusPath).tabIndex = -1;
    focusPath = path;
    if (path !== null) markerFor(path).tabIndex = 0;
  }
  function setVisible(paths) {
    visible = new Set(paths ?? notes.map(({ path }) => path));
    for (const [path, button] of buttons) button.hidden = !visible.has(path);
    if (!visible.has(hoveredPath)) hoveredPath = null;
    if (!visible.has(keyboardPath)) keyboardPath = null;
    if (!visible.has(focusPath)) setFocusPath(visible.values().next().value ?? null);
    highlightedProjection = null;
    updateHighlights();
  }
  function fit(animate = false) {
    clickAnchor = null;
    if (!width || !height) {
      fitPending = true;
      return;
    }
    if (projection === "3d") {
      stopOrbitDrift();
      orbit = { ...DEFAULT_ORBIT };
      const availableRadius = Math.max(20, Math.min(width, height) * 0.39);
      moveCamera(DEFAULT_CENTER, availableRadius / astra.raioGlobo, animate);
      return;
    }
    let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
    for (const path of visible) {
      const p = positions.get(path);
      if (!p) continue;
      left = Math.min(left, p.x);
      top = Math.min(top, p.y);
      right = Math.max(right, p.x);
      bottom = Math.max(bottom, p.y);
    }
    if (left !== Infinity) {
      const next = Math.max(0.01, Math.min(1.1,
        (width - 80) / Math.max(96, right - left),
        (height - 90) / Math.max(96, bottom - top)));
      moveCamera({ x: (left + right) / 2, y: (top + bottom) / 2 }, next, animate);
    }
    drawSoon();
  }
  function canAnimate() {
    return !reducedMotion.matches && document.documentElement.dataset.movimento !== "reduzido" &&
      !container.closest("[inert],[hidden]");
  }
  function moveCamera(destination, scale, animate) {
    cancelAnimationFrame(animation);
    if (!animate || !canAnimate()) {
      center = destination;
      zoom = scale;
      drawSoon();
      return;
    }
    const start = performance.now();
    const origin = center, initialZoom = zoom;
    function step(now) {
      if (!canAnimate()) return;
      const progress = Math.max(0, Math.min(1, (now - start) / 220));
      const eased = 1 - (1 - progress) ** 3;
      center = {
        x: origin.x + (destination.x - origin.x) * eased,
        y: origin.y + (destination.y - origin.y) * eased,
        z: (origin.z ?? 0) + ((destination.z ?? 0) - (origin.z ?? 0)) * eased,
      };
      zoom = initialZoom + (scale - initialZoom) * eased;
      drawSoon();
      if (progress < 1) animation = requestAnimationFrame(step);
    }
    animation = requestAnimationFrame(step);
  }
  function zoomButton(factor) {
    clickAnchor = null;
    moveCamera(center, Math.min(4, Math.max(0.01, zoom * factor)), true);
  }
  function changeZoom(factor, at = { x: width / 2, y: height / 2 }, target = at) {
    const next = Math.min(4, Math.max(0.01, zoom * factor));
    const dx = (at.x - width / 2) / zoom - (target.x - width / 2) / next;
    const dy = (at.y - height / 2) / zoom - (target.y - height / 2) / next;
    stopOrbitDrift();
    clickAnchor = null;
    moveCamera(panCamera(center, dx, dy), next, false);
  }
  function panCamera(origin, dx, dy) {
    if (projection === "2d") return { x: origin.x + dx, y: origin.y + dy, z: 0 };
    const sinYaw = Math.sin(orbit.yaw), cosYaw = Math.cos(orbit.yaw);
    const depth = -dy * Math.sin(orbit.pitch);
    return {
      x: origin.x + dx * cosYaw + depth * sinYaw,
      y: origin.y + dy * Math.cos(orbit.pitch),
      z: (origin.z ?? 0) - dx * sinYaw + depth * cosYaw,
    };
  }
  function rotate(dx, dy) {
    orbit = {
      yaw: (orbit.yaw + dx * 0.007) % (2 * Math.PI),
      pitch: Math.max(-1.38, Math.min(1.38, orbit.pitch + dy * 0.007)),
    };
    drawSoon();
  }
  function stopOrbitDrift() {
    orbitImpulse = orbitDriftAt = null;
  }

  function advanceOrbit(now) {
    if (orbitDriftAt === null) return;
    if (!canAnimate() || !orbitImpulse || now - orbitImpulse.end > 460) {
      stopOrbitDrift();
      return;
    }
    const frames = Math.max(0, Math.min(2, (now - orbitDriftAt) / 16.67));
    orbitDriftAt = now;
    orbitImpulse.x *= 0.87 ** frames;
    orbitImpulse.y *= 0.87 ** frames;
    if (Math.hypot(orbitImpulse.x, orbitImpulse.y) < 0.15) stopOrbitDrift();
    else rotate(orbitImpulse.x * frames, orbitImpulse.y * frames);
  }
  function focusNeighbor(path, key) {
    const from = astra.projetar(path);
    if (!from) return;
    const horizontal = key === "ArrowLeft" || key === "ArrowRight";
    const direction = key === "ArrowRight" || key === "ArrowDown" ? 1 : -1;
    let next, closest = Infinity;
    for (const other of visible) {
      const to = astra.projetar(other);
      if (!to || (projection === "3d" && !to.visible)) continue;
      const forward = direction * (horizontal ? to.sx - from.sx : to.sy - from.sy);
      if (forward <= 0) continue;
      const across = horizontal ? to.sy - from.sy : to.sx - from.sx;
      const rank = Math.hypot(forward, 2 * across);
      if (rank < closest) { next = other; closest = rank; }
    }
    if (next === undefined) return;
    const position = astra.projetar(next);
    if (position.sx < 36 || position.sx > width - 36 || position.sy < 36 || position.sy > height - 36) {
      const world = projection === "3d" ? astra.posicaoNoGlobo(next) : positions.get(next);
      moveCamera(world, zoom, false);
      clickAnchor = null;
    }
    markerFor(next).focus({ preventScroll: true });
  }

  function drawSoon() {
    if (!frame) frame = requestAnimationFrame(draw);
  }
  function placeMarker(button, projected, x, y, priority) {
    button.style.left = `${(projected.sx - x) / zoom}px`;
    button.style.top = `${(projected.sy - y) / zoom}px`;
    button.style.zIndex = String(priority - Math.min(19999, Math.max(0, Math.round(projected.depth))));
  }

  function drawDenseMarkers(x, y) {
    // Large maps keep DOM markers for nearby labels and the roving keyboard focus.
    // The full index and projected points remain available to search and spatial navigation.
    const next = new Set([highlightedPath, selection, keyboardPath, ...highlightedNeighbors]);
    if (largeMap) next.add(focusPath);
    next.delete(null);
    for (const path of anchored) {
      if (!next.has(path) || !astra.projetar(path)?.visible) {
        buttons.get(path).classList.remove("vault-map__node--anchored");
        anchored.delete(path);
      }
    }
    if (largeMap) {
      for (const [path, button] of buttons) {
        if (next.has(path)) continue;
        button.remove();
        buttons.delete(path);
        labels.delete(path);
      }
    }
    for (const path of next) {
      const projected = astra.projetar(path);
      if (!visible.has(path) || !projected?.visible) continue;
      const button = markerFor(path);
      button.classList.toggle("vault-map__node--highlighted", path === highlightedPath);
      button.classList.toggle("vault-map__node--related", highlightedNeighbors.has(path));
      if (!anchored.has(path)) {
        anchored.add(path);
        button.classList.add("vault-map__node--anchored");
      }
      placeMarker(button, projected, x, y, path === highlightedPath ? 60000 : 40000);
      labels.get(path).style.setProperty("--map-label-offset", `${projected.sr + 5}px`);
    }
  }

  function draw(now) {
    frame = 0;
    if (!width || !height) return;
    advanceOrbit(now);
    const x = width / 2 - center.x * zoom;
    const y = height / 2 - center.y * zoom;
    if (x !== lastX || y !== lastY || zoom !== lastZoom) {
      camera.style.transform = `translate3d(${x}px,${y}px,0) scale(${zoom})`;
      lastX = x;
      lastY = y;
      if (lastZoom !== zoom) {
        lastZoom = zoom;
        camera.style.setProperty("--map-inverse-zoom", String(1 / zoom));
        camera.style.setProperty("--map-marker-scale", String(Math.min(1.45, Math.max(0.62, zoom))));
      }
    }
    if (!context) return;
    const density = Math.min(devicePixelRatio || 1, 2);
    const pixelWidth = Math.round(width * density), pixelHeight = Math.round(height * density);
    if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
      canvas.width = pixelWidth;
      canvas.height = pixelHeight;
    }
    const selected = visible.has(selection) ? selection : null;
    const elapsed = now - highlightedAt;
    const dense = hasDenseMarkers();
    const animated = selected !== null && selected === highlightedPath && elapsed < PULSE_DURATION &&
      (!dense || (incoming.get(selected)?.size ?? 0) + (outgoing.get(selected)?.size ?? 0) <= 48) && canAnimate();
    const dark = document.documentElement.dataset.tema === "escuro" ||
      (document.documentElement.dataset.tema !== "claro" && scheme.matches);
    const progress = globeEnteredAt !== null && canAnimate() ?
      Math.max(0, Math.min(1, (now - globeEnteredAt) / GLOBE_TRANSITION)) : 1;
    if (progress === 1) globeEnteredAt = null;
    const globeProgress = progress * progress * (3 - 2 * progress);
    astra.desenhar(context, {
      width, height, density, now, zoom, center, visible, dark, selection: selected,
      highlight: highlightedPath,
      orbit: projection === "3d" ? { yaw: orbit.yaw - 0.48 * (1 - globeProgress), pitch: orbit.pitch } : null,
      globeProgress,
      denseOrbit: dense,
      pulseProgress: animated ? Math.max(0, elapsed / PULSE_DURATION) : null,
    });

    if (dense) drawDenseMarkers(x, y);
    else for (const [path, button] of buttons) {
      if (projection === "2d" && renderedProjection !== projection) {
        const position = positions.get(path);
        button.style.left = `${position.x}px`;
        button.style.top = `${position.y}px`;
        button.style.zIndex = "";
      }
      if (!visible.has(path)) continue;
      const projected = astra.projetar(path);
      button.hidden = !projected || (projection === "3d" && !projected.visible);
      if (button.hidden) continue;
      if (projection === "3d") {
        const priority = path === highlightedPath ? 60000 : highlightedNeighbors.has(path) ? 40000 : 20000;
        placeMarker(button, projected, x, y, priority);
      }
      labels.get(path).style.setProperty("--map-label-offset", `${projected.sr + 5}px`);
    }
    renderedProjection = projection;
    if (animated || globeEnteredAt !== null) drawSoon();
  }

  const resize = new ResizeObserver(([{ contentRect }]) => {
    const { width: nextWidth, height: nextHeight } = contentRect;
    if (!nextWidth || !nextHeight) return;
    width = nextWidth;
    height = nextHeight;
    if (fitPending) {
      fitPending = false;
      fit();
    } else {
      if (clickAnchor && performance.now() < clickAnchor.until) {
        const anchor = clickAnchor;
        const dx = anchor.x - Math.min(anchor.x, width - 24) + (width - anchor.width) / 2;
        const dy = anchor.y - Math.min(anchor.y, height - 24) + (height - anchor.height) / 2;
        center = panCamera(anchor.center, dx / anchor.scale, dy / anchor.scale);
      }
      drawSoon();
    }
  });
  resize.observe(viewport);
  const scheme = matchMedia("(prefers-color-scheme: dark)");
  listen(scheme, "change", drawSoon);
  listen(reducedMotion, "change", drawSoon);
  const appearance = new MutationObserver(drawSoon);
  appearance.observe(document.documentElement, { attributes: true, attributeFilter: ["data-tema", "data-movimento"] });

  function coordinates(event) {
    const rect = viewport.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }
  function startDragging() {
    if (dragging) return;
    dragging = true;
    previewWithPointer(null);
    viewport.classList.add("vault-map__viewport--dragging");
  }
  function stopDragging() {
    if (!dragging) return;
    dragging = false;
    suppressClickUntil = performance.now() + 120;
    if (orbitImpulse && canAnimate() && performance.now() - orbitImpulse.time < 85) {
      orbitDriftAt = orbitImpulse.end = performance.now();
      drawSoon();
    }
    viewport.classList.remove("vault-map__viewport--dragging");
  }
  function dragMap(from, to, pan = false) {
    if (projection !== "3d" || pan) {
      changeZoom(1, from, to);
      return;
    }
    const x = to.x - from.x, y = to.y - from.y;
    const time = performance.now();
    const rate = orbitImpulse ? 16.67 / Math.max(12, time - orbitImpulse.time) : 0.55;
    const limit = (value) => Math.max(-22, Math.min(22, value * rate));
    orbitImpulse = { x: limit(x), y: limit(y), time };
    rotate(x, y);
  }
  function pinchBetween([fromA, fromB], [toA, toB]) {
    const midpoint = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
    const distance = (a, b) => Math.max(1, Math.hypot(a.x - b.x, a.y - b.y));
    changeZoom(distance(toA, toB) / distance(fromA, fromB), midpoint(fromA, fromB), midpoint(toA, toB));
  }

  listen(viewport, "wheel", (event) => {
    event.preventDefault();
    if (trackpadGesture || touches.size) return;
    const delta = event.deltaMode === 1 ? event.deltaY * 16 : event.deltaY;
    changeZoom(Math.exp(-delta * 0.0025), coordinates(event));
  }, { passive: false });
  listen(viewport, "gesturestart", (event) => {
    event.preventDefault();
    if (touches.size || pointers.size) return;
    cancelAnimationFrame(animation);
    stopOrbitDrift();
    previewWithPointer(null);
    const at = coordinates(event);
    trackpadGesture = {
      scale: 1,
      at: at.x >= 0 && at.x <= width && at.y >= 0 && at.y <= height ? at : undefined,
    };
  }, { passive: false });
  listen(window, "gesturechange", (event) => {
    if (!trackpadGesture) return;
    event.preventDefault();
    if (!Number.isFinite(event.scale) || event.scale <= 0) return;
    changeZoom(event.scale / trackpadGesture.scale, trackpadGesture.at);
    trackpadGesture.scale = event.scale;
  }, { passive: false });
  function endTrackpadGesture() { trackpadGesture = null; }
  listen(window, "gestureend", endTrackpadGesture);
  listen(window, "blur", endTrackpadGesture);

  if (useTouchEvents) {
    // Um único fluxo trata cada toque, inclusive quando o Safari também envia PointerEvent.
    listen(viewport, "touchstart", (event) => {
      if (pointers.size) return;
      endTrackpadGesture();
      cancelAnimationFrame(animation);
      stopOrbitDrift();
      for (const touch of Array.from(event.changedTouches)) {
        const point = coordinates(touch);
        touches.set(touch.identifier, { ...point, start: point });
      }
      if (touches.size < 2) return;
      pinching = true;
      startDragging();
      event.preventDefault();
    }, { passive: false });
    listen(viewport, "touchmove", (event) => {
      if (!touches.size) return;
      const previous = [...touches.values()];
      for (const touch of Array.from(event.changedTouches)) {
        const point = touches.get(touch.identifier);
        if (point) touches.set(touch.identifier, { ...coordinates(touch), start: point.start });
      }
      const current = [...touches.values()];
      if (current.length >= 2) {
        pinchBetween(previous, current);
      } else if (!pinching) {
        const [from] = previous, [to] = current;
        if (Math.hypot(to.x - to.start.x, to.y - to.start.y) > 6) startDragging();
        if (dragging) dragMap(from, to);
      }
      if (dragging) event.preventDefault();
    }, { passive: false });
    function endTouch(event) {
      if (!touches.size) return;
      if (dragging) event.preventDefault();
      if (event.type === "touchcancel") stopOrbitDrift();
      for (const touch of Array.from(event.changedTouches)) touches.delete(touch.identifier);
      if (!touches.size) {
        pinching = false;
        stopDragging();
      }
    }
    listen(viewport, "touchend", endTouch, { passive: false });
    listen(viewport, "touchcancel", endTouch, { passive: false });
  }

  listen(viewport, "pointerdown", (event) => {
    if (event.button !== 0 || touches.size || (useTouchEvents && event.pointerType === "touch")) return;
    cancelAnimationFrame(animation);
    stopOrbitDrift();
    const point = coordinates(event);
    pointers.set(event.pointerId, { ...point, start: point });
    if (pointers.size >= 2) {
      startDragging();
      for (const id of pointers.keys()) viewport.setPointerCapture(id);
    }
  });
  listen(viewport, "pointermove", (event) => {
    const previous = pointers.get(event.pointerId);
    if (!previous) {
      if (hasDenseMarkers() && event.pointerType === "mouse" && !dragging) {
        const { x, y } = coordinates(event);
        const path = astra.localizar(x, y, 9);
        if (hoveredPath !== path) previewWithPointer(path);
        viewport.classList.toggle("vault-map__viewport--over-note", path !== null);
      }
      return;
    }
    const point = coordinates(event);
    const other = [...pointers].find(([id]) => id !== event.pointerId)?.[1];
    if (other) {
      pinchBetween([previous, other], [point, other]);
    } else {
      if (!dragging && Math.hypot(point.x - previous.start.x, point.y - previous.start.y) > 6) {
        startDragging();
        viewport.setPointerCapture(event.pointerId);
      }
      if (dragging) dragMap(previous, point, event.shiftKey);
    }
    pointers.set(event.pointerId, { ...point, start: previous.start });
  });
  listen(viewport, "pointerleave", () => {
    if (hasDenseMarkers()) {
      previewWithPointer(null);
      viewport.classList.remove("vault-map__viewport--over-note");
    }
  });
  function endPointer(event) {
    if (!pointers.delete(event.pointerId)) return;
    if (event.type === "pointercancel") stopOrbitDrift();
    if (!pointers.size) stopDragging();
  }
  listen(window, "pointerup", endPointer);
  listen(window, "pointercancel", endPointer);
  listen(viewport, "lostpointercapture", endPointer);
  listen(viewport, "keydown", (event) => {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
    const note = markerPath(event.target);
    if (note !== undefined && event.key === "Enter") {
      event.preventDefault();
      if (!event.repeat) onOpen(note);
      return;
    }
    const arrow = ARROW_OFFSETS.get(event.key);
    if (arrow) {
      if (note !== undefined) focusNeighbor(note, event.key);
      else if (projection === "3d" && !event.shiftKey) rotate(...arrow);
      else changeZoom(1, { x: arrow[0], y: arrow[1] }, { x: 0, y: 0 });
      event.preventDefault();
      return;
    }
    switch (event.key) {
      case "+": case "=": changeZoom(1.3); break;
      case "-": changeZoom(1 / 1.3); break;
      case "0": fit(); break;
      default: return;
    }
    event.preventDefault();
  });
  describeProjection();
  container.dataset.astra = "true";
  setVisible(null);

  return {
    select, clearSelection, fit, setVisible, setProjection,
    focus() { (buttons.get(focusPath) || viewport).focus({ preventScroll: true }); },
    destroy() {
      controller.abort();
      resize.disconnect();
      appearance.disconnect();
      cancelAnimationFrame(frame);
      cancelAnimationFrame(animation);
      delete container.dataset.astra;
      delete container.dataset.projection;
      container.removeAttribute("data-dense-orbit");
      container.classList.remove("vault-map");
      container.replaceChildren();
    },
  };
}
