#!/usr/bin/env node
/**
 * Deterministic plan-page and semantic SVG schematic renderer for `build-in-zo`.
 * Zero external dependencies. Runs on Node 18+ and Bun.
 *
 * Usage:
 *   node scripts/render-plan.mjs spec.json -o plan.html
 *   node scripts/render-plan.mjs spec.json --json-payload create.json
 *   node scripts/render-plan.mjs spec.json --json-payload update.json --file-id kb_fil_... --expected-revision 1
 *   node scripts/render-plan.mjs --diagram diagram.json -o diagram.svg [--figure]
 *   node scripts/render-plan.mjs --index plans.json -o index.html [--json-payload index-create.json]
 *
 * Options:
 *   -o, --output <path>            Write rendered HTML or SVG to file (default: stdout unless --json-payload only)
 *   --template <path>              Custom HTML template path (default: ../references/plan-template.html)
 *   --json-payload <path>          Write ready-to-upload JSON for zo.file.create / zo.file.update
 *   --parent-path <path>           Knowledge parent folder path (default: /workspace/_zo-plans)
 *   --parent-home <home>           Alternative to --parent-path (e.g. "workspace", "shared", "private")
 *   --file-id <id>                 Emit zo.file.update payload for this existing Knowledge file ID
 *   --expected-revision <n>        Expected revision for zo.file.update payload
 *   --idempotency-key <key>        Optional idempotency_key on zo.file.create payload
 *   --strict                       Exit 1 if any schematic check reports a layout warning
 *   --figure                       With --diagram, wrap SVG in a full <figure class="diagram"> block
 */

import { readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const DEFAULT_TEMPLATE = resolve(__dirname, "../references/plan-template.html");

const VALID_KINDS = new Set(["actor", "step", "agent", "choice", "store", "system"]);
const VALID_TONES = new Set(["slate", "cobalt", "teal", "indigo", "orange"]);
const VALID_ELBOWS = new Set(["auto", "hv", "vh", "fork", "over", "under"]);

const GRID = {
  dot: 16,
  cardW: 144,
  wideCardW: 176,
  cardH: 64,
  colGap: 80,
  wideColGap: 64,
  rowGap: 52,
  padX: 32,
  padY: 32,
  outerLane: 28,
  outerShift: 48,
  zonePadX: 16,
  zonePadTop: 28,
  zonePadBottom: 14,
  cardRadius: 6,
  barW: 5,
  storeCapH: 7,
  hexCut: 14,
  edgeRadius: 6,
  headLen: 6.5,
  headHalfW: 3.1,
  tipGap: 1.5,
  labelGap: 7,
  labelLine: 12.5,
  titleCharW: 6.3,
  subCharW: 5.1,
  labelCharW: 5.9,
};

const n = (v) => (Number.isInteger(v) ? String(v) : String(+v.toFixed(2)));

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function escapeXml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function sanitizeHref(raw) {
  const href = String(raw ?? "").trim();
  if (
    href.startsWith("https://") ||
    href.startsWith("http://") ||
    href.startsWith("#") ||
    href.startsWith("./") ||
    href.startsWith("../")
  ) {
    return href;
  }
  return null;
}

/**
 * Lightweight safe inline formatting for plain prose strings:
 * supports `code`, **bold**, *italic*, and [label](url).
 */
function formatInline(raw) {
  const input = String(raw ?? "");
  const tokens = [];
  const stash = (html) => {
    const idx = tokens.length;
    tokens.push(html);
    return `\u0000${idx}\u0000`;
  };

  let text = input.replace(/`([^`\n]+)`/g, (_, code) => stash(`<code>${escapeHtml(code)}</code>`));
  text = text.replace(/\[([^\]\n]+)\]\(([^)\s]+)\)/g, (match, label, url) => {
    const safe = sanitizeHref(url);
    if (!safe) return match;
    const isExternal = safe.startsWith("http://") || safe.startsWith("https://");
    const attrs = isExternal ? ' target="_blank" rel="noopener noreferrer"' : "";
    return stash(`<a href="${escapeHtml(safe)}"${attrs}>${escapeHtml(label)}</a>`);
  });

  text = escapeHtml(text);
  text = text.replace(/\*\*([^*\n]+)\*\*/g, "<strong>$1</strong>");
  text = text.replace(/(^|[\s(])\*([^*\n]+)\*(?=[\s).,;:!?]|$)/g, "$1<em>$2</em>");
  return text.replace(/\u0000(\d+)\u0000/g, (_, idx) => tokens[Number(idx)]);
}

function slugify(value) {
  return String(value ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "system-plan";
}

function unit(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  return [dx / len, dy / len, len];
}

function dedupePoints(points) {
  const out = [];
  for (const pt of points) {
    const prev = out[out.length - 1];
    if (!prev || Math.abs(prev.x - pt.x) > 0.01 || Math.abs(prev.y - pt.y) > 0.01) {
      out.push({ x: pt.x, y: pt.y });
    }
  }
  const clean = [];
  for (let i = 0; i < out.length; i++) {
    const prev = clean[clean.length - 1];
    const curr = out[i];
    const next = out[i + 1];
    if (
      prev &&
      next &&
      ((Math.abs(prev.x - curr.x) < 0.01 && Math.abs(curr.x - next.x) < 0.01) ||
        (Math.abs(prev.y - curr.y) < 0.01 && Math.abs(curr.y - next.y) < 0.01))
    ) {
      continue;
    }
    clean.push(curr);
  }
  return clean;
}

function arrowTriangle(fromPt, tipTarget) {
  const [ux, uy] = unit(fromPt, tipTarget);
  const tipX = tipTarget.x - ux * GRID.tipGap;
  const tipY = tipTarget.y - uy * GRID.tipGap;
  const baseX = tipX - ux * GRID.headLen;
  const baseY = tipY - uy * GRID.headLen;
  const px = -uy * GRID.headHalfW;
  const py = ux * GRID.headHalfW;
  return `${n(tipX)},${n(tipY)} ${n(baseX + px)},${n(baseY + py)} ${n(baseX - px)},${n(baseY - py)}`;
}

function roundedEdgePath(points, heads) {
  const pts = points.map((p) => ({ ...p }));
  const last = pts.length - 1;
  if (last < 1) return "";
  const trim = GRID.headLen + GRID.tipGap - 0.8;
  if (heads !== "none") {
    const [ux, uy] = unit(pts[last - 1], pts[last]);
    pts[last] = { x: pts[last].x - ux * trim, y: pts[last].y - uy * trim };
  }
  if (heads === "both") {
    const [ux, uy] = unit(pts[0], pts[1]);
    pts[0] = { x: pts[0].x + ux * trim, y: pts[0].y + uy * trim };
  }
  let d = `M${n(pts[0].x)},${n(pts[0].y)}`;
  for (let i = 1; i < last; i++) {
    const [ax, ay, alen] = unit(pts[i - 1], pts[i]);
    const [bx, by, blen] = unit(pts[i], pts[i + 1]);
    const r = Math.min(GRID.edgeRadius, alen / 2, blen / 2);
    if (r < 0.5) {
      d += ` L${n(pts[i].x)},${n(pts[i].y)}`;
      continue;
    }
    const sweep = ax * by - ay * bx > 0 ? 1 : 0;
    d +=
      ` L${n(pts[i].x - ax * r)},${n(pts[i].y - ay * r)}` +
      ` A${n(r)},${n(r)} 0 0 ${sweep} ${n(pts[i].x + bx * r)},${n(pts[i].y + by * r)}`;
  }
  return `${d} L${n(pts[last].x)},${n(pts[last].y)}`;
}

function labelBounds(label) {
  const w = Math.max(...label.lines.map((line) => line.length * GRID.labelCharW));
  const h = label.lines.length * GRID.labelLine;
  switch (label.place) {
    case "above":
      return { x1: label.x - w / 2, x2: label.x + w / 2, y1: label.y - GRID.labelGap - h, y2: label.y - GRID.labelGap };
    case "below":
      return { x1: label.x - w / 2, x2: label.x + w / 2, y1: label.y + GRID.labelGap, y2: label.y + GRID.labelGap + h };
    case "right":
      return { x1: label.x + GRID.labelGap, x2: label.x + GRID.labelGap + w, y1: label.y - h / 2, y2: label.y + h / 2 };
    case "left":
      return { x1: label.x - GRID.labelGap - w, x2: label.x - GRID.labelGap, y1: label.y - h / 2, y2: label.y + h / 2 };
  }
}

/**
 * Pure deterministic grid layout + orthogonal edge router with multi-port spreading.
 */
function layoutDiagram(spec) {
  const nodesSpec = Array.isArray(spec.nodes) ? spec.nodes : [];
  const edgesSpec = Array.isArray(spec.edges) ? spec.edges : [];
  const zonesSpec = Array.isArray(spec.zones) ? spec.zones : [];
  const errors = [];

  if (!nodesSpec.length) {
    throw new Error(`Diagram "${spec.title || spec.fig || "untitled"}" has no nodes.`);
  }

  const cardW = spec.wide ? GRID.wideCardW : GRID.cardW;
  const colGap = spec.wide ? GRID.wideColGap : GRID.colGap;
  const { cardH, rowGap, padX, padY } = GRID;

  const nodeById = new Map();
  const occupied = new Set();
  for (const node of nodesSpec) {
    if (!node.id || typeof node.id !== "string") {
      errors.push(`Every node must have a string "id".`);
      continue;
    }
    if (nodeById.has(node.id)) {
      errors.push(`Duplicate node id "${node.id}".`);
    }
    if (!VALID_KINDS.has(node.kind)) {
      errors.push(`Node "${node.id}" has invalid kind "${node.kind}" (expected actor|step|agent|choice|store|system).`);
    }
    const cellKey = `${node.col},${node.row}`;
    if (occupied.has(cellKey)) {
      errors.push(`Node "${node.id}" shares grid cell (${node.col}, ${node.row}) with another node.`);
    }
    occupied.add(cellKey);
    nodeById.set(node.id, node);
  }

  const maxCol = Math.max(0, ...nodesSpec.map((nd) => nd.col));
  const maxRow = Math.max(0, ...nodesSpec.map((nd) => nd.row));

  const rowBlocked = (row, c1, c2) => {
    const lo = Math.min(c1, c2);
    const hi = Math.max(c1, c2);
    for (let c = lo + 1; c < hi; c++) {
      if (occupied.has(`${c},${row}`)) return true;
    }
    return false;
  };

  const colBlocked = (col, r1, r2) => {
    const lo = Math.min(r1, r2);
    const hi = Math.max(r1, r2);
    for (let r = lo + 1; r < hi; r++) {
      if (occupied.has(`${col},${r}`)) return true;
    }
    return false;
  };

  const resolvedEdges = [];
  for (const edge of edgesSpec) {
    const from = nodeById.get(edge.from);
    const to = nodeById.get(edge.to);
    if (!from || !to) {
      errors.push(`Edge references unknown node: ${edge.from} -> ${edge.to}`);
      continue;
    }
    const requested = edge.elbow || "auto";
    if (!VALID_ELBOWS.has(requested)) {
      errors.push(`Edge ${edge.from} -> ${edge.to} has invalid elbow "${requested}".`);
    }
    let mode = requested;
    if (mode === "auto") {
      if (from.row === to.row) {
        mode = rowBlocked(from.row, from.col, to.col) ? "under" : "auto";
      } else if (from.col === to.col) {
        mode = colBlocked(from.col, from.row, to.row) ? "fork" : "auto";
      } else {
        mode = occupied.has(`${to.col},${from.row}`) ? "vh" : "hv";
      }
    }
    resolvedEdges.push({ edge, from, to, mode });
  }

  let needsTopOuter = false;
  let needsBottomOuter = false;
  let topOuterCount = 0;
  let bottomOuterCount = 0;
  for (const item of resolvedEdges) {
    if (item.mode === "over" && Math.min(item.from.row, item.to.row) === 0) {
      needsTopOuter = true;
      topOuterCount++;
    }
    if (item.mode === "under" && Math.max(item.from.row, item.to.row) === maxRow) {
      needsBottomOuter = true;
      bottomOuterCount++;
    }
  }

  const hasZones = zonesSpec.length > 0;
  const topPad = padY + (hasZones ? 20 : 0) + (needsTopOuter ? GRID.outerShift + Math.max(0, topOuterCount - 1) * 18 : 0);
  const bottomPad = padY + (hasZones ? 10 : 0) + (needsBottomOuter ? GRID.outerShift + Math.max(0, bottomOuterCount - 1) * 18 : 0);
  const sidePad = padX + (hasZones ? 12 : 0);

  const nodes = nodesSpec.map((nd) => {
    const x = sidePad + nd.col * (cardW + colGap);
    const y = topPad + nd.row * (cardH + rowGap);
    return {
      id: nd.id,
      kind: VALID_KINDS.has(nd.kind) ? nd.kind : "step",
      title: String(nd.title ?? nd.id),
      sub: nd.sub ? String(nd.sub) : undefined,
      col: nd.col,
      row: nd.row,
      x,
      y,
      w: cardW,
      h: cardH,
      cx: x + cardW / 2,
      cy: y + cardH / 2,
      right: x + cardW,
      bottom: y + cardH,
    };
  });
  const drawnById = new Map(nodes.map((nd) => [nd.id, nd]));

  // Determine attachment sides for port-spreading
  const sideGroups = new Map();
  const registerPort = (nodeId, side, ref, sortKey) => {
    const key = `${nodeId}:${side}`;
    if (!sideGroups.has(key)) sideGroups.set(key, []);
    sideGroups.get(key).push({ ref, sortKey });
  };

  for (let i = 0; i < resolvedEdges.length; i++) {
    const item = resolvedEdges[i];
    const f = drawnById.get(item.from.id);
    const t = drawnById.get(item.to.id);
    const goingRight = t.col >= f.col;
    const goingDown = t.row >= f.row;

    let fromSide;
    let toSide;
    if (item.mode === "over") {
      fromSide = "top";
      toSide = "top";
    } else if (item.mode === "under") {
      fromSide = "bottom";
      toSide = "bottom";
    } else if (item.mode === "fork") {
      if (f.col === t.col) {
        fromSide = "right";
        toSide = "right";
      } else {
        fromSide = goingRight ? "right" : "left";
        toSide = goingRight ? "left" : "right";
      }
    } else if (f.row === t.row && item.mode === "auto") {
      fromSide = goingRight ? "right" : "left";
      toSide = goingRight ? "left" : "right";
    } else if (f.col === t.col && item.mode === "auto") {
      fromSide = goingDown ? "bottom" : "top";
      toSide = goingDown ? "top" : "bottom";
    } else if (item.mode === "hv") {
      fromSide = goingRight ? "right" : "left";
      toSide = goingDown ? "top" : "bottom";
    } else {
      fromSide = goingDown ? "bottom" : "top";
      toSide = goingRight ? "left" : "right";
    }

    item.fromSide = fromSide;
    item.toSide = toSide;
    item.fromOffset = 0;
    item.toOffset = 0;

    // Fork fan-out / fan-in intentionally share a single center trunk on the shared side
    const shareForkFrom = item.mode === "fork" && f.col !== t.col;
    const shareForkTo = item.mode === "fork" && f.col !== t.col;
    const horizontalFrom = fromSide === "top" || fromSide === "bottom";
    const horizontalTo = toSide === "top" || toSide === "bottom";

    if (!shareForkFrom) {
      registerPort(f.id, fromSide, { item, end: "from" }, horizontalFrom ? t.cx : t.cy);
    }
    if (!shareForkTo) {
      registerPort(t.id, toSide, { item, end: "to" }, horizontalTo ? f.cx : f.cy);
    }
  }

  for (const [key, list] of sideGroups.entries()) {
    if (list.length <= 1) continue;
    const [, side] = key.split(":");
    const isHoriz = side === "top" || side === "bottom";
    list.sort((a, b) => a.sortKey - b.sortKey);
    const step = isHoriz ? Math.min(26, (cardW - 44) / Math.max(1, list.length - 1)) : Math.min(14, (cardH - 28) / Math.max(1, list.length - 1));
    const mid = (list.length - 1) / 2;
    list.forEach((entry, idx) => {
      const off = (idx - mid) * step;
      if (entry.ref.end === "from") entry.ref.item.fromOffset = off;
      else entry.ref.item.toOffset = off;
    });
  }

  let overSeen = 0;
  let underSeen = 0;
  const edges = resolvedEdges.map((item) => {
    const { edge, mode, fromOffset, toOffset } = item;
    const f = drawnById.get(item.from.id);
    const t = drawnById.get(item.to.id);
    const goingRight = t.col >= f.col;
    const goingDown = t.row >= f.row;
    const side = edge.labelSide || "auto";
    const hPlace = side === "bottom" ? "below" : "above";
    const vPlace = side === "left" ? "left" : "right";
    const extraLane = Number(edge.laneOffset || 0);

    let raw;
    let anchor;
    let place;

    if (mode === "over" || mode === "under") {
      const over = mode === "over";
      const outer = over ? Math.min(f.row, t.row) === 0 : Math.max(f.row, t.row) === maxRow;
      const idx = over ? overSeen++ : underSeen++;
      const baseOffset = outer ? GRID.outerLane + idx * 18 : rowGap / 2 + (idx % 2 === 1 ? 10 : 0);
      const laneY = over
        ? Math.min(f.y, t.y) - baseOffset - extraLane
        : Math.max(f.bottom, t.bottom) + baseOffset + extraLane;
      const fx = f.cx + fromOffset;
      const tx = t.cx + toOffset;
      raw = [
        { x: fx, y: over ? f.y : f.bottom },
        { x: fx, y: laneY },
        { x: tx, y: laneY },
        { x: tx, y: over ? t.y : t.bottom },
      ];
      anchor = { x: (fx + tx) / 2, y: laneY };
      place = side === "auto" ? (over ? "above" : "below") : hPlace;
    } else if (mode === "fork") {
      if (f.col === t.col) {
        const laneX = f.right + Math.min(colGap / 2, 26) + extraLane;
        raw = [
          { x: f.right, y: f.cy + fromOffset },
          { x: laneX, y: f.cy + fromOffset },
          { x: laneX, y: t.cy + toOffset },
          { x: t.right, y: t.cy + toOffset },
        ];
        anchor = { x: laneX, y: (f.cy + t.cy) / 2 };
        place = "right";
      } else {
        const startX = goingRight ? f.right : f.x;
        const endX = goingRight ? t.x : t.right;
        const midX = (startX + endX) / 2 + extraLane;
        raw = [
          { x: startX, y: f.cy },
          { x: midX, y: f.cy },
          { x: midX, y: t.cy },
          { x: endX, y: t.cy },
        ];
        anchor = { x: (midX + endX) / 2, y: t.cy };
        place = hPlace;
      }
    } else if (f.row === t.row && mode === "auto") {
      const startX = goingRight ? f.right : f.x;
      const endX = goingRight ? t.x : t.right;
      const fy = f.cy + fromOffset;
      const ty = t.cy + toOffset;
      if (Math.abs(fy - ty) < 0.5) {
        raw = [
          { x: startX, y: fy },
          { x: endX, y: ty },
        ];
        anchor = { x: (startX + endX) / 2, y: fy };
      } else {
        const midX = (startX + endX) / 2 + extraLane;
        raw = [
          { x: startX, y: fy },
          { x: midX, y: fy },
          { x: midX, y: ty },
          { x: endX, y: ty },
        ];
        anchor = { x: (startX + midX) / 2, y: fy };
      }
      place = hPlace;
    } else if (f.col === t.col && mode === "auto") {
      const startY = goingDown ? f.bottom : f.y;
      const endY = goingDown ? t.y : t.bottom;
      const fx = f.cx + fromOffset;
      const tx = t.cx + toOffset;
      if (Math.abs(fx - tx) < 0.5) {
        raw = [
          { x: fx, y: startY },
          { x: tx, y: endY },
        ];
        anchor = { x: fx, y: (startY + endY) / 2 };
      } else {
        const midY = (startY + endY) / 2 + extraLane;
        raw = [
          { x: fx, y: startY },
          { x: fx, y: midY },
          { x: tx, y: midY },
          { x: tx, y: endY },
        ];
        anchor = { x: (fx + tx) / 2, y: midY };
      }
      place = vPlace;
    } else if (mode === "hv") {
      const startX = goingRight ? f.right : f.x;
      const fy = f.cy + fromOffset;
      const tx = t.cx + toOffset;
      const endY = goingDown ? t.y : t.bottom;
      raw = [
        { x: startX, y: fy },
        { x: tx, y: fy },
        { x: tx, y: endY },
      ];
      const hLen = Math.abs(tx - startX);
      const vLen = Math.abs(endY - fy);
      if (hLen >= vLen * 0.7 || side === "top" || side === "bottom") {
        anchor = { x: (startX + tx) / 2, y: fy };
        place = hPlace;
      } else {
        anchor = { x: tx, y: (fy + endY) / 2 };
        place = vPlace;
      }
    } else {
      const fx = f.cx + fromOffset;
      const startY = goingDown ? f.bottom : f.y;
      const endX = goingRight ? t.x : t.right;
      const ty = t.cy + toOffset;
      raw = [
        { x: fx, y: startY },
        { x: fx, y: ty },
        { x: endX, y: ty },
      ];
      const hLen = Math.abs(endX - fx);
      const vLen = Math.abs(ty - startY);
      if (hLen >= vLen * 0.7 || side === "top" || side === "bottom") {
        anchor = { x: (fx + endX) / 2, y: ty };
        place = hPlace;
      } else {
        anchor = { x: fx, y: (startY + ty) / 2 };
        place = vPlace;
      }
    }

    const dashed = Boolean(edge.dashed || edge.style === "dashed");
    const heads = edge.bidirectional ? "both" : edge.heads || "end";
    const labelText = edge.label ? String(edge.label).trim() : "";
    return {
      from: f.id,
      to: t.id,
      mode,
      dashed,
      heads,
      points: dedupePoints(raw),
      title: `${f.title.replace(/\n/g, " ")} to ${t.title.replace(/\n/g, " ")}${labelText ? `: ${labelText.replace(/\n/g, " ")}` : ""}`,
      label: labelText ? { lines: labelText.split("\n"), place, x: anchor.x, y: anchor.y } : undefined,
    };
  });

  const zones = zonesSpec.map((z) => {
    const c1 = z.colStart ?? 0;
    const c2 = z.colEnd ?? c1;
    const r1 = z.rowStart ?? 0;
    const r2 = z.rowEnd ?? r1;
    const x = sidePad + c1 * (cardW + colGap) - GRID.zonePadX;
    const y = topPad + r1 * (cardH + rowGap) - GRID.zonePadTop;
    const w = (c2 - c1 + 1) * cardW + (c2 - c1) * colGap + GRID.zonePadX * 2;
    const h = (r2 - r1 + 1) * cardH + (r2 - r1) * rowGap + GRID.zonePadTop + GRID.zonePadBottom;
    return { title: String(z.title ?? ""), x, y, w, h };
  });

  const width = sidePad * 2 + (maxCol + 1) * cardW + maxCol * colGap;
  const height = topPad + bottomPad + (maxRow + 1) * cardH + maxRow * rowGap;

  return { width, height, nodes, edges, zones, errors };
}

function segmentCrossesNode(a, b, node) {
  const eps = 1;
  if (Math.abs(a.y - b.y) < 0.05) {
    return (
      a.y > node.y + eps &&
      a.y < node.bottom - eps &&
      Math.max(a.x, b.x) > node.x + eps &&
      Math.min(a.x, b.x) < node.right - eps
    );
  }
  return (
    a.x > node.x + eps &&
    a.x < node.right - eps &&
    Math.max(a.y, b.y) > node.y + eps &&
    Math.min(a.y, b.y) < node.bottom - eps
  );
}

function segmentsCrossStrict(a1, a2, b1, b2) {
  const eps = 2;
  const aHoriz = Math.abs(a1.y - a2.y) < 0.05;
  const bHoriz = Math.abs(b1.y - b2.y) < 0.05;
  if (aHoriz === bHoriz) return false;
  const [h1, h2, v1, v2] = aHoriz ? [a1, a2, b1, b2] : [b1, b2, a1, a2];
  const minHx = Math.min(h1.x, h2.x);
  const maxHx = Math.max(h1.x, h2.x);
  const minVy = Math.min(v1.y, v2.y);
  const maxVy = Math.max(v1.y, v2.y);
  return v1.x > minHx + eps && v1.x < maxHx - eps && h1.y > minVy + eps && h1.y < maxVy - eps;
}

function checkDiagram(name, drawing) {
  const issues = [...drawing.errors.map((e) => `${name}: ${e}`)];

  for (const nd of drawing.nodes) {
    const pad = nd.kind === "choice" ? 28 : nd.kind === "actor" ? 24 : nd.kind === "agent" || nd.kind === "system" ? 22 : 16;
    const room = nd.w - pad;
    const titleLines = nd.title.split("\n");
    if (titleLines.length > 2) {
      issues.push(`${name}:${nd.id} title has more than 2 lines.`);
    }
    if (titleLines.length > 1 && nd.sub) {
      issues.push(`${name}:${nd.id} has both a 2-line title and a sublabel; keep title to 1 line when sub is set.`);
    }
    for (const ln of titleLines) {
      if (ln.length * GRID.titleCharW > room) {
        issues.push(`${name}:${nd.id} title "${ln}" may overflow (${ln.length} chars; shorten or set "wide": true).`);
      }
    }
    if (nd.sub && nd.sub.length * GRID.subCharW > room) {
      issues.push(`${name}:${nd.id} sublabel "${nd.sub}" may overflow (${nd.sub.length} chars; shorten or set "wide": true).`);
    }
  }

  const labelBoxes = [];
  for (let ei = 0; ei < drawing.edges.length; ei++) {
    const edge = drawing.edges[ei];
    for (const pt of edge.points) {
      if (pt.x < 1 || pt.x > drawing.width - 1 || pt.y < 1 || pt.y > drawing.height - 1) {
        issues.push(`${name}: edge ${edge.from}->${edge.to} approaches/leaves diagram bounds.`);
        break;
      }
    }
    for (let i = 0; i < edge.points.length - 1; i++) {
      const a = edge.points[i];
      const b = edge.points[i + 1];
      for (const nd of drawing.nodes) {
        if (nd.id === edge.from || nd.id === edge.to) continue;
        if (segmentCrossesNode(a, b, nd)) {
          issues.push(`${name}: edge ${edge.from}->${edge.to} crosses node "${nd.id}".`);
        }
      }
      for (let ej = ei + 1; ej < drawing.edges.length; ej++) {
        const other = drawing.edges[ej];
        for (let j = 0; j < other.points.length - 1; j++) {
          if (segmentsCrossStrict(a, b, other.points[j], other.points[j + 1])) {
            issues.push(`${name}: edge ${edge.from}->${edge.to} crosses ${other.from}->${other.to}.`);
          }
        }
      }
    }

    if (edge.label) {
      const box = labelBounds(edge.label);
      const txt = edge.label.lines.join(" ");
      if (box.x1 < 1 || box.x2 > drawing.width - 1 || box.y1 < 1 || box.y2 > drawing.height - 1) {
        issues.push(`${name}: label "${txt}" clips diagram edge.`);
      }
      for (const nd of drawing.nodes) {
        if (box.x2 > nd.x + 2 && box.x1 < nd.right - 2 && box.y2 > nd.y + 2 && box.y1 < nd.bottom - 2) {
          issues.push(`${name}: label "${txt}" overlaps node "${nd.id}".`);
        }
      }
      for (const prev of labelBoxes) {
        if (box.x2 > prev.x1 && box.x1 < prev.x2 && box.y2 > prev.y1 && box.y1 < prev.y2) {
          issues.push(`${name}: label "${txt}" overlaps label "${prev.txt}".`);
        }
      }
      for (const z of drawing.zones) {
        if (!z.title) continue;
        const zx1 = z.x + 8;
        const zx2 = z.x + 14 + z.title.length * 6.4;
        const zy1 = z.y + 5;
        const zy2 = z.y + 21;
        if (box.x2 > zx1 && box.x1 < zx2 && box.y2 > zy1 && box.y1 < zy2) {
          issues.push(`${name}: label "${txt}" overlaps zone title "${z.title}".`);
        }
      }
      labelBoxes.push({ txt, ...box });
      for (let ej = 0; ej < drawing.edges.length; ej++) {
        if (ej === ei) continue;
        const other = drawing.edges[ej];
        for (let j = 0; j < other.points.length - 1; j++) {
          const a = other.points[j];
          const b = other.points[j + 1];
          if (
            Math.max(a.x, b.x) > box.x1 &&
            Math.min(a.x, b.x) < box.x2 &&
            Math.max(a.y, b.y) > box.y1 &&
            Math.min(a.y, b.y) < box.y2
          ) {
            issues.push(`${name}: label "${txt}" sits on edge ${other.from}->${other.to}.`);
          }
        }
      }
    }
  }

  return issues;
}

function leftStripePath(x, y, h, r, w) {
  return `M${n(x + r)},${n(y)} L${n(x + w)},${n(y)} L${n(x + w)},${n(y + h)} L${n(x + r)},${n(y + h)} Q${n(x)},${n(y + h)} ${n(x)},${n(y + h - r)} L${n(x)},${n(y + r)} Q${n(x)},${n(y)} ${n(x + r)},${n(y)} Z`;
}

function topCapPath(x, y, w, r, capH) {
  return `M${n(x)},${n(y + r)} Q${n(x)},${n(y)} ${n(x + r)},${n(y)} L${n(x + w - r)},${n(y)} Q${n(x + w)},${n(y)} ${n(x + w)},${n(y + r)} L${n(x + w)},${n(y + capH)} L${n(x)},${n(y + capH)} Z`;
}

function renderNodeSvg(nd) {
  const { x, y, w, h, kind } = nd;
  const r = GRID.cardRadius;
  let shape = "";
  let textCx = nd.cx;
  let textCy = nd.cy;

  if (kind === "actor") {
    shape = `<rect class="dg-shape" x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" rx="${n(h / 2)}"/>`;
  } else if (kind === "choice") {
    const c = GRID.hexCut;
    const pts = `${n(x + c)},${n(y)} ${n(x + w - c)},${n(y)} ${n(x + w)},${n(nd.cy)} ${n(x + w - c)},${n(y + h)} ${n(x + c)},${n(y + h)} ${n(x)},${n(nd.cy)}`;
    shape = `<polygon class="dg-shape" points="${pts}"/>`;
  } else if (kind === "agent") {
    shape =
      `<rect class="dg-shape" x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" rx="${r}"/>` +
      `<path class="dg-agent-bar" d="${leftStripePath(x, y, h, r, GRID.barW)}"/>`;
    textCx += GRID.barW / 2;
  } else if (kind === "system") {
    shape =
      `<rect class="dg-shape" x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" rx="${r}"/>` +
      `<path class="dg-sys-bar" d="${leftStripePath(x, y, h, r, GRID.barW)}"/>`;
    textCx += GRID.barW / 2;
  } else if (kind === "store") {
    shape =
      `<rect class="dg-shape" x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" rx="${r}"/>` +
      `<path class="dg-store-cap" d="${topCapPath(x, y, w, r, GRID.storeCapH)}"/>`;
    textCy += GRID.storeCapH / 2;
  } else {
    shape = `<rect class="dg-shape" x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" rx="${r}"/>`;
  }

  const lines = nd.title.split("\n");
  let textXml = "";
  if (lines.length === 2) {
    textXml =
      `<text x="${n(textCx)}" y="${n(textCy - 4)}">${escapeXml(lines[0])}</text>` +
      `<text x="${n(textCx)}" y="${n(textCy + 11)}">${escapeXml(lines[1])}</text>`;
  } else if (nd.sub) {
    textXml =
      `<text x="${n(textCx)}" y="${n(textCy - 3.5)}">${escapeXml(lines[0])}</text>` +
      `<text class="sub" x="${n(textCx)}" y="${n(textCy + 12)}">${escapeXml(nd.sub)}</text>`;
  } else {
    textXml = `<text x="${n(textCx)}" y="${n(textCy + 4)}">${escapeXml(lines[0])}</text>`;
  }

  return `  <g class="dg-node dg-${kind}" data-node-id="${escapeXml(nd.id)}">${shape}${textXml}</g>`;
}

function renderEdgeLabelSvg(edge) {
  const lb = edge.label;
  if (!lb) return "";
  const k = lb.lines.length;
  const vertical = lb.place === "left" || lb.place === "right";
  const x = lb.place === "right" ? lb.x + GRID.labelGap : lb.place === "left" ? lb.x - GRID.labelGap : lb.x;
  const cls = lb.place === "right" ? "dg-label start" : lb.place === "left" ? "dg-label end" : "dg-label";
  return lb.lines
    .map((line, i) => {
      const y = vertical
        ? lb.y - (GRID.labelLine * k) / 2 + GRID.labelLine * i + 9.5
        : lb.place === "above"
          ? lb.y - GRID.labelGap - GRID.labelLine * (k - 1 - i) - 2.5
          : lb.y + GRID.labelGap + GRID.labelLine * i + 9.5;
      return `  <text class="${cls}" data-from="${escapeXml(edge.from)}" data-to="${escapeXml(edge.to)}" x="${n(x)}" y="${n(y)}">${escapeXml(line)}</text>`;
    })
    .join("\n");
}

function renderDiagramSvg(spec, drawing) {
  const aria = spec.ariaLabel || `${spec.title || "System architecture"} schematic with ${drawing.nodes.length} nodes and ${drawing.edges.length} connections`;
  const parts = [];

  for (const z of drawing.zones) {
    parts.push(
      `  <g class="dg-zone">` +
        `<rect x="${n(z.x)}" y="${n(z.y)}" width="${n(z.w)}" height="${n(z.h)}" rx="10"/>` +
        (z.title ? `<text x="${n(z.x + 12)}" y="${n(z.y + 17)}">${escapeXml(z.title)}</text>` : "") +
        `</g>`
    );
  }

  for (const e of drawing.edges) {
    const d = roundedEdgePath(e.points, e.heads);
    const cls = e.dashed ? "dg-edge dashed" : "dg-edge";
    const headCls = e.dashed ? "dg-head dashed" : "dg-head";
    const data = `data-from="${escapeXml(e.from)}" data-to="${escapeXml(e.to)}"`;
    parts.push(`  <path class="${cls}" ${data} d="${d}"><title>${escapeXml(e.title)}</title></path>`);
    if (e.heads !== "none" && e.points.length >= 2) {
      const pts = arrowTriangle(e.points[e.points.length - 2], e.points[e.points.length - 1]);
      parts.push(`  <polygon class="${headCls}" ${data} points="${pts}"/>`);
    }
    if (e.heads === "both" && e.points.length >= 2) {
      const pts = arrowTriangle(e.points[1], e.points[0]);
      parts.push(`  <polygon class="${headCls}" ${data} points="${pts}"/>`);
    }
  }

  for (const nd of drawing.nodes) {
    parts.push(renderNodeSvg(nd));
  }

  for (const e of drawing.edges) {
    const xml = renderEdgeLabelSvg(e);
    if (xml) parts.push(xml);
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${escapeXml(aria)}" width="${n(drawing.width)}" height="${n(drawing.height)}" viewBox="0 0 ${n(drawing.width)} ${n(drawing.height)}">\n${parts.join("\n")}\n</svg>`;
}

function renderLegendHtml(kindsUsed) {
  const showSystem = kindsUsed.has("system");
  return `<div class="dg-legend" aria-label="How to read these diagrams">
  <span class="lg-item"><svg width="24" height="14" viewBox="0 0 24 14" aria-hidden="true"><rect x="1" y="1" width="22" height="12" rx="6" fill="var(--paper-bone)" stroke="var(--actor-stroke)" stroke-width="1.15"/></svg>Trigger, source, or person</span>
  <span class="lg-item"><svg width="24" height="14" viewBox="0 0 24 14" aria-hidden="true"><rect x="1" y="1" width="22" height="12" rx="3" fill="var(--surface)" stroke="var(--edge)" stroke-width="1.15"/></svg>Ordinary code</span>
  <span class="lg-item"><svg width="24" height="14" viewBox="0 0 24 14" aria-hidden="true"><rect x="1" y="1" width="22" height="12" rx="3" fill="var(--surface)" stroke="var(--agent)" stroke-width="1.45"/><path d="M4,1 L5.5,1 L5.5,13 L4,13 Q1,13 1,10 L1,4 Q1,1 4,1 Z" fill="var(--agent)"/></svg>AI agent judgment</span>
  <span class="lg-item"><svg width="24" height="14" viewBox="0 0 24 14" aria-hidden="true"><polygon points="5,1 19,1 23,7 19,13 5,13 1,7" fill="var(--choice-fill)" stroke="var(--edge)" stroke-width="1.15"/></svg>Fixed check</span>
  <span class="lg-item"><svg width="24" height="14" viewBox="0 0 24 14" aria-hidden="true"><rect x="1" y="1" width="22" height="12" rx="3" fill="var(--surface)" stroke="var(--edge)" stroke-width="1.15"/><path d="M1,4 Q1,1 4,1 L20,1 Q23,1 23,4 L23,4.5 L1,4.5 Z" fill="var(--ink)"/></svg>Database or Knowledge</span>${
    showSystem
      ? `\n  <span class="lg-item"><svg width="24" height="14" viewBox="0 0 24 14" aria-hidden="true"><rect x="1" y="1" width="22" height="12" rx="3" fill="var(--surface)" stroke="var(--edge)" stroke-width="1.15"/><path d="M4,1 L5.5,1 L5.5,13 L4,13 Q1,13 1,10 L1,4 Q1,1 4,1 Z" fill="var(--hue)"/></svg>Named subsystem</span>`
      : ""
  }
  <span class="lg-item"><svg width="24" height="14" viewBox="0 0 24 14" aria-hidden="true"><line x1="1" y1="7" x2="23" y2="7" stroke="var(--edge-soft)" stroke-width="1.25" stroke-dasharray="3.5 2.5"/></svg>Read, feedback, or fallback</span>
</div>`;
}

function renderFigureBlock(spec, figIndex, warnings) {
  const figLabel = spec.fig || `FIG ${String(figIndex).padStart(2, "0")}`;
  const drawing = layoutDiagram(spec);
  warnings.push(...checkDiagram(figLabel, drawing));
  const svg = renderDiagramSvg(spec, drawing);
  const kinds = new Set(drawing.nodes.map((nd) => nd.kind));
  const showLegend = spec.showLegend ?? figIndex === 1;
  const caption = spec.caption ? `\n  <figcaption>${formatInline(spec.caption)}</figcaption>` : "";
  const legend = showLegend ? `\n  ${renderLegendHtml(kinds)}` : "";
  return `<figure class="diagram">
  <div class="dg-head-bar">
    <div class="dg-head-left">
      <span class="dg-fig">${escapeHtml(figLabel)}</span>
      <span class="dg-title">${escapeHtml(spec.title || "Architecture schematic")}</span>
    </div>
  </div>
  <div class="dg-scroll">
${svg}
  </div>${legend}${caption}
</figure>`;
}

function renderBlock(block, state) {
  switch (block.type) {
    case "prose": {
      const parts = [];
      if (block.heading) parts.push(`<h3>${formatInline(block.heading)}</h3>`);
      for (const p of block.paragraphs || []) {
        parts.push(`<p>${formatInline(p)}</p>`);
      }
      if (block.bullets && block.bullets.length) {
        parts.push(`<ul>${block.bullets.map((b) => `<li>${formatInline(b)}</li>`).join("")}</ul>`);
      }
      if (block.ordered && block.ordered.length) {
        parts.push(`<ol>${block.ordered.map((b) => `<li>${formatInline(b)}</li>`).join("")}</ol>`);
      }
      return `<div class="prose block">\n${parts.join("\n")}\n</div>`;
    }
    case "figure": {
      state.figCount += 1;
      return renderFigureBlock(block, state.figCount, state.warnings);
    }
    case "cards": {
      const colsCls = block.cols === 3 ? " cols-3" : "";
      const cards = (block.items || [])
        .map((item) => {
          const tagCls = item.tagTone === "agent" ? " agent" : item.tagTone === "accent" ? " accent" : "";
          const tag = item.tag ? `<span class="card-tag${tagCls}">${escapeHtml(item.tag)}</span>` : "";
          const paragraphs = Array.isArray(item.body) ? item.body : [item.body];
          const bodyHtml = paragraphs.filter(Boolean).map((p) => `<p>${formatInline(p)}</p>`).join("");
          return `<article class="card${item.warm ? " warm" : ""}">${tag}<h4>${formatInline(item.title)}</h4>${bodyHtml}</article>`;
        })
        .join("\n");
      return `<div class="cards-grid${colsCls}">\n${cards}\n</div>`;
    }
    case "flow": {
      const steps = (block.steps || [])
        .map((st, idx) => {
          const k = st.label || `STEP ${String(idx + 1).padStart(2, "0")}`;
          return `<div class="flow-step"><span class="flow-k">${escapeHtml(k)}</span><h4>${formatInline(st.title)}</h4><p>${formatInline(st.body)}</p></div>`;
        })
        .join("\n");
      return `<div class="flow-steps">\n${steps}\n</div>`;
    }
    case "rules": {
      const items = (block.items || [])
        .map((r, idx) => {
          const num = String(idx + 1).padStart(2, "0");
          return `<li><span class="rule-num">${num}</span><div class="rule-body"><strong>${formatInline(r.title)}</strong><p>${formatInline(r.body)}</p></div></li>`;
        })
        .join("\n");
      return `<ol class="rules-list">\n${items}\n</ol>`;
    }
    case "callout": {
      const cls = block.variant === "warn" ? "callout warn" : "callout";
      const title = block.title ? `<p class="callout-title">${escapeHtml(block.title)}</p>` : "";
      const body = block.body ? `<p>${formatInline(block.body)}</p>` : "";
      const bullets = block.bullets?.length
        ? `<ul>${block.bullets.map((b) => `<li>${formatInline(b)}</li>`).join("")}</ul>`
        : "";
      return `<aside class="${cls}">${title}${body}${bullets}</aside>`;
    }
    case "table": {
      const head = (block.headers || []).map((h) => `<th>${escapeHtml(h)}</th>`).join("");
      const rows = (block.rows || [])
        .map((row) => `<tr>${row.map((cell) => `<td>${formatInline(cell)}</td>`).join("")}</tr>`)
        .join("\n");
      return `<div class="table-wrap"><table><thead><tr>${head}</tr></thead><tbody>\n${rows}\n</tbody></table></div>`;
    }
    case "code": {
      const lang = block.language ? ` data-lang="${escapeHtml(block.language)}"` : "";
      return `<pre${lang}><code>${escapeHtml(block.content || "")}</code></pre>`;
    }
    case "html":
      return String(block.content || "");
    default:
      throw new Error(`Unknown section block type: "${block.type}"`);
  }
}

function renderPlanPage(spec, templateHtml, parentPath) {
  const tone = VALID_TONES.has(spec.tone) ? spec.tone : "slate";
  const slug = slugify(spec.slug || spec.title);
  const statusRaw = String(spec.status || "Proposed").trim();
  const statusKey = statusRaw.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  const updated = spec.updated || new Date().toISOString().slice(0, 10);
  const canonicalPath = spec.canonicalPath || `${parentPath.replace(/\/+$/, "")}/${slug}.html`;

  const brandParts = [];
  if (spec.indexHref) {
    const safeIdx = sanitizeHref(spec.indexHref);
    if (safeIdx) brandParts.push(`<a href="${escapeHtml(safeIdx)}">← All plans</a><span class="doc-sep" aria-hidden="true">·</span>`);
  }
  brandParts.push(`<span>${escapeHtml(spec.workspaceName ? `${spec.workspaceName} · Zo Cloud` : "Zo Cloud · System plan")}</span>`);
  if (spec.tag) {
    brandParts.push(`<span class="doc-sep" aria-hidden="true">·</span><span><code>${escapeHtml(spec.tag)}</code></span>`);
  }

  const hasPrompt = Boolean(spec.buildSpec && spec.buildSpec.prompt && String(spec.buildSpec.prompt).trim());
  const heroActions = hasPrompt
    ? `<span data-copy-slot="hero" data-js-only></span>\n        <a class="btn-ghost" href="#build-spec">Inspect build spec ↓</a>`
    : spec.sections?.length
      ? `<a class="btn-ghost" href="#${escapeHtml(slugify(spec.sections[0].id || spec.sections[0].title))}">Start reading ↓</a>`
      : "";

  const factsHtml = spec.facts?.length
    ? `<dl class="facts">\n        ${spec.facts
        .map((f) => `<div><dt>${escapeHtml(f.label)}</dt><dd>${formatInline(f.value)}</dd></div>`)
        .join("\n        ")}\n      </dl>`
    : "";

  const state = { figCount: 0, warnings: [] };
  const tocLinks = [];
  const sectionsHtml = (spec.sections || [])
    .map((sec, idx) => {
      const id = slugify(sec.id || sec.title || `section-${idx + 1}`);
      const num = sec.number || String(idx + 1).padStart(2, "0");
      tocLinks.push(`<a href="#${escapeHtml(id)}">${escapeHtml(sec.navLabel || sec.title)}</a>`);
      const lede = sec.lede ? `\n    <p class="sec-lede">${formatInline(sec.lede)}</p>` : "";
      const blocks = (sec.blocks || []).map((b) => renderBlock(b, state)).join("\n\n");
      return `<section id="${escapeHtml(id)}" class="plan-section${idx === 0 ? " first" : ""}">
  <div class="sec-head">
    <span class="sec-num">${escapeHtml(num)}</span>
    <h2>${formatInline(sec.title)}</h2>${lede}
  </div>
${blocks}
</section>`;
    })
    .join("\n\n");

  let buildSpecHtml = "";
  if (hasPrompt) {
    const bs = spec.buildSpec;
    const promptNum = bs.number || String((spec.sections?.length || 0) + 1).padStart(2, "0");
    const promptText = String(bs.prompt).trim();
    const lineCount = promptText.split("\n").length;
    tocLinks.push(`<a href="#build-spec">${escapeHtml(bs.navLabel || "Build spec")}</a>`);
    const bullets = bs.highlights?.length
      ? `<ul class="prompt-meta">\n      ${bs.highlights.map((h) => `<li>${formatInline(h)}</li>`).join("\n      ")}\n    </ul>`
      : "";
    buildSpecHtml = `<section id="build-spec" class="plan-section">
  <div class="sec-head">
    <span class="sec-num">${escapeHtml(promptNum)}</span>
    <h2>${escapeHtml(bs.sectionTitle || "Build specification")}</h2>
    <p class="sec-lede">${formatInline(bs.sectionLede || "Formal resource contracts, defaults, permissions, guardrails, and step-by-step verification ready to execute in this workspace.")}</p>
  </div>
  <div class="prompt-panel">
    <h3>${escapeHtml(bs.cardTitle || "Executable agent build prompt")}</h3>
    <p>${formatInline(bs.cardIntro || "Copy or expand the specification below and hand it to a Zo Agent, Claude Code, Codex, or Cursor connected to your workspace.")}</p>
    ${bullets}
    <div class="hero-actions">
      <span data-copy-slot="panel" data-js-only></span>
      <span class="action-hint">${formatInline(bs.hint || "Confirm the defaults in Step 0 first, or override any source, schedule, model, or spend cap.")}</span>
    </div>
    <details class="prompt-preview"${bs.openByDefault ? " open" : ""}>
      <summary>Inspect full build prompt (${lineCount} lines)</summary>
      <div class="prompt-preview-bar">
        <span>${lineCount} lines · complete build specification</span>
        <span data-copy-slot="compact" data-js-only></span>
      </div>
      <pre class="prompt-code" id="prompt-preview-code">${escapeHtml(promptText)}</pre>
    </details>
  </div>
</section>`;
  }

  const tocHtml = tocLinks.length > 1
    ? `<nav class="toc" aria-label="On this page">\n    ${tocLinks.join("\n    ")}\n  </nav>`
    : "";

  const replacements = {
    PAGE_TITLE: escapeHtml(spec.title || "System plan"),
    META_DESCRIPTION: escapeHtml(spec.description || spec.lede || "Zo Cloud system architecture plan"),
    TONE: tone,
    DOC_BAR_LEFT: brandParts.join(" "),
    STATUS_KEY: escapeHtml(statusKey),
    STATUS_LABEL: escapeHtml(statusRaw),
    EYEBROW_LABEL: escapeHtml(spec.eyebrow || "Architecture plan"),
    UPDATED_ISO: escapeHtml(updated),
    LEDE_PARAGRAPH: formatInline(spec.lede || ""),
    HERO_ACTIONS: heroActions,
    SPEC_STRIP_HTML: factsHtml,
    TOC_HTML: tocHtml,
    BODY_SECTIONS: sectionsHtml,
    BUILD_SPEC_SECTION: buildSpecHtml,
    CANONICAL_PATH: escapeHtml(canonicalPath),
    FOOTER_RIGHT: escapeHtml(spec.footerRight || `${state.figCount} ${state.figCount === 1 ? "diagram" : "diagrams"} · Updated ${updated}`),
  };

  let html = templateHtml;
  for (const [key, val] of Object.entries(replacements)) {
    html = html.replaceAll(`{{${key}}}`, val);
  }
  return { html, slug, figCount: state.figCount, warnings: state.warnings };
}

function renderIndexPage(indexSpec, templateHtml, parentPath) {
  const plans = Array.isArray(indexSpec.plans) ? indexSpec.plans : [];
  const updated = indexSpec.updated || new Date().toISOString().slice(0, 10);
  const tone = VALID_TONES.has(indexSpec.tone) ? indexSpec.tone : "slate";
  const canonicalPath = `${parentPath.replace(/\/+$/, "")}/index.html`;
  const totalFigs = plans.reduce((acc, p) => acc + (Number(p.figures) || 0), 0);

  const cardsHtml = plans.length
    ? `<div class="plan-index-grid">\n${plans
        .map((p) => {
          const slug = slugify(p.slug || p.title);
          const href = sanitizeHref(p.appUrl || p.href || `./${slug}.html`) || `./${slug}.html`;
          const status = String(p.status || "Proposed");
          const statusKey = status.toLowerCase().replace(/[^a-z0-9]+/g, "-");
          const meta = [p.figures ? `${p.figures} ${p.figures === 1 ? "fig" : "figs"}` : "", p.updated || ""].filter(Boolean).join(" · ");
          return `<a class="plan-card tone-${VALID_TONES.has(p.tone) ? p.tone : "slate"}" href="${escapeHtml(href)}">
  <div><span class="status-pill" data-status="${escapeHtml(statusKey)}"><span class="status-dot"></span>${escapeHtml(status)}</span></div>
  <h3>${escapeHtml(p.title || slug)}</h3>
  <p>${formatInline(p.summary || "")}</p>
  <div class="plan-card-foot"><span>${escapeHtml(meta || slug)}</span><span aria-hidden="true">→</span></div>
</a>`;
        })
        .join("\n")}\n</div>`
    : `<p class="prose">No system plans saved yet. Run the <code>build-in-zo</code> skill on any multi-resource system to save your first plan here.</p>`;

  const factsHtml = `<dl class="facts">
        <div><dt>Plans</dt><dd>${plans.length}</dd></div>
        <div><dt>Diagrams</dt><dd>${totalFigs}</dd></div>
        <div><dt>Folder</dt><dd><code>${escapeHtml(parentPath)}</code></dd></div>
        <div><dt>Updated</dt><dd><time datetime="${escapeHtml(updated)}">${escapeHtml(updated)}</time></dd></div>
      </dl>`;

  const replacements = {
    PAGE_TITLE: escapeHtml(indexSpec.title || "Workspace System Plans"),
    META_DESCRIPTION: escapeHtml(indexSpec.description || "Private catalog of Zo Cloud architecture plans saved in Knowledge."),
    TONE: tone,
    DOC_BAR_LEFT: `<span>${escapeHtml(indexSpec.workspaceName ? `${indexSpec.workspaceName} · Zo Cloud` : "Zo Cloud")}</span>`,
    STATUS_KEY: "live",
    STATUS_LABEL: "Private KB",
    EYEBROW_LABEL: "System plans index",
    UPDATED_ISO: escapeHtml(updated),
    LEDE_PARAGRAPH: formatInline(indexSpec.lede || "Architecture sheets saved by `build-in-zo`. Each page explains how a system works in plain English, diagrams its boundaries, and stores the full build specification."),
    HERO_ACTIONS: "",
    SPEC_STRIP_HTML: factsHtml,
    TOC_HTML: "",
    BODY_SECTIONS: `<section id="plans" class="plan-section first">\n${cardsHtml}\n</section>`,
    BUILD_SPEC_SECTION: "",
    CANONICAL_PATH: escapeHtml(canonicalPath),
    FOOTER_RIGHT: escapeHtml(`${plans.length} ${plans.length === 1 ? "plan" : "plans"} · Updated ${updated}`),
  };

  let html = templateHtml;
  for (const [key, val] of Object.entries(replacements)) {
    html = html.replaceAll(`{{${key}}}`, val);
  }
  return { html, slug: "index" };
}

function parseArgs(argv) {
  const args = {
    mode: "plan",
    input: null,
    output: null,
    template: DEFAULT_TEMPLATE,
    jsonPayload: null,
    parentPath: "/workspace/_zo-plans",
    parentHome: null,
    fileId: null,
    expectedRevision: null,
    idempotencyKey: null,
    strict: false,
    figure: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "-h" || a === "--help") {
      args.help = true;
    } else if (a === "--diagram") {
      args.mode = "diagram";
      args.input = argv[++i];
    } else if (a === "--index") {
      args.mode = "index";
      args.input = argv[++i];
    } else if (a === "-o" || a === "--output") {
      args.output = argv[++i];
    } else if (a === "--template") {
      args.template = argv[++i];
    } else if (a === "--json-payload") {
      args.jsonPayload = argv[++i];
    } else if (a === "--parent-path") {
      args.parentPath = argv[++i];
    } else if (a === "--parent-home") {
      args.parentHome = argv[++i];
    } else if (a === "--file-id") {
      args.fileId = argv[++i];
    } else if (a === "--expected-revision") {
      args.expectedRevision = Number(argv[++i]);
    } else if (a === "--idempotency-key") {
      args.idempotencyKey = argv[++i];
    } else if (a === "--strict") {
      args.strict = true;
    } else if (a === "--figure") {
      args.figure = true;
    } else if (!a.startsWith("-") && !args.input) {
      args.input = a;
    } else {
      throw new Error(`Unknown option: ${a}`);
    }
  }
  return args;
}

function buildUploadPayload(args, fileName, html) {
  if (args.fileId) {
    if (!Number.isInteger(args.expectedRevision) || args.expectedRevision < 1) {
      throw new Error("--expected-revision <integer >= 1> is required with --file-id.");
    }
    return {
      file_id: args.fileId,
      expected_revision: args.expectedRevision,
      media_type: "text/html",
      content: html,
    };
  }
    if (args.parentHome) {
      const payload = {
        parent_home: args.parentHome,
        name: fileName,
        media_type: "text/html",
        content: html,
      };
      if (args.idempotencyKey) payload.idempotency_key = args.idempotencyKey;
      return payload;
    }
    const payload = {
      parent_path: args.parentPath,
      create_parent_folders: true,
      name: fileName,
      media_type: "text/html",
      content: html,
    };
    if (args.idempotencyKey) payload.idempotency_key = args.idempotencyKey;
    return payload;
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help || !args.input) {
    console.error(
      "Usage:\n" +
        "  node render-plan.mjs <spec.json> [-o plan.html] [--json-payload payload.json] [--strict]\n" +
        "  node render-plan.mjs --diagram <diagram.json> [-o diagram.svg] [--figure] [--strict]\n" +
        "  node render-plan.mjs --index <plans.json> [-o index.html] [--json-payload payload.json]"
    );
    process.exit(args.help ? 0 : 2);
  }

  const raw = args.input === "-" ? readFileSync(0, "utf8") : readFileSync(args.input, "utf8");
  const spec = JSON.parse(raw);

  if (args.mode === "diagram") {
    const warnings = [];
    let out;
    if (args.figure) {
      out = renderFigureBlock(spec, 1, warnings);
    } else {
      const drawing = layoutDiagram(spec);
      warnings.push(...checkDiagram(spec.fig || "FIG 01", drawing));
      out = renderDiagramSvg(spec, drawing);
    }
    for (const w of warnings) console.error(`[warn] ${w}`);
    if (args.strict && warnings.length) process.exit(1);
    if (args.output) writeFileSync(args.output, out, "utf8");
    else process.stdout.write(out + "\n");
    return;
  }

  const templateHtml = readFileSync(args.template, "utf8");

  if (args.mode === "index") {
    const { html } = renderIndexPage(spec, templateHtml, args.parentPath);
    if (args.output) writeFileSync(args.output, html, "utf8");
    if (args.jsonPayload) {
      const payload = buildUploadPayload(args, "index.html", html);
      writeFileSync(args.jsonPayload, JSON.stringify(payload), "utf8");
    }
    if (!args.output && !args.jsonPayload) process.stdout.write(html);
    console.error(`[ok] Rendered index.html (${Buffer.byteLength(html, "utf8")} bytes)`);
    return;
  }

  const result = renderPlanPage(spec, templateHtml, args.parentPath);
  for (const w of result.warnings) console.error(`[warn] ${w}`);
  if (args.strict && result.warnings.length) {
    console.error(`[fail] ${result.warnings.length} diagram layout warning(s) under --strict.`);
    process.exit(1);
  }
  const fileName = `${result.slug}.html`;
  if (args.output) writeFileSync(args.output, result.html, "utf8");
  if (args.jsonPayload) {
    const payload = buildUploadPayload(args, fileName, result.html);
    writeFileSync(args.jsonPayload, JSON.stringify(payload), "utf8");
  }
  if (!args.output && !args.jsonPayload) process.stdout.write(result.html);
  console.error(
    `[ok] Rendered ${fileName} (${result.figCount} figure(s), ${Buffer.byteLength(result.html, "utf8")} bytes, ${result.warnings.length} warning(s))`
  );
}

main();
