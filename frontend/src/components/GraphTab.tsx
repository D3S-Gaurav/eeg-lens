import { useEffect, useMemo, useRef, useState } from "react";
import ForceGraph2D from "react-force-graph-2d";
import type { GraphNode, SearchResult } from "../types";

// Restrained encoding: node type is shown by shape and fill, not by extra hues.
const INK = "#1c1b19";
const ACCENT = "#213f6b";
const PAPER = "#f6f3ec";
const TOPIC = "#8a8478";

type SimNode = GraphNode & { x?: number; y?: number };

function radius(n: GraphNode) {
  return 2.5 + Math.sqrt(n.size) * 1.2;
}

export function GraphTab({ result, onPick }: { result: SearchResult; onPick: (n: GraphNode) => void }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const fgRef = useRef<any>(null);
  const [width, setWidth] = useState(900);
  const [hover, setHover] = useState<SimNode | null>(null);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setWidth(Math.max(320, Math.floor(entry.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // the force engine mutates its input, so hand it copies
  const data = useMemo(
    () => ({
      nodes: result.graph.nodes.map((n) => ({ ...n })),
      links: result.graph.edges.map((e) => ({ ...e })),
    }),
    [result],
  );

  // spread nodes out: the default charge packs 30+ labelled nodes on top of each other
  useEffect(() => {
    const fg = fgRef.current;
    if (!fg) return;
    fg.d3Force("charge")?.strength(-220);
    fg.d3Force("link")?.distance(70);
    fg.d3ReheatSimulation();
  }, [data]);

  if (!data.nodes.length) {
    return (
      <div className="empty">
        <p>No methods or datasets were recognised, so there is nothing to connect.</p>
      </div>
    );
  }

  return (
    <div className="graph">
      <div className="graph-head">
        <ul className="legend small">
          <li>
            <svg width="12" height="12" aria-hidden><circle cx="6" cy="6" r="5" fill={ACCENT} /></svg> Method
          </li>
          <li>
            <svg width="12" height="12" aria-hidden><circle cx="6" cy="6" r="4.5" fill={PAPER} stroke={INK} strokeWidth="1.5" /></svg> Dataset
          </li>
          <li>
            <svg width="12" height="12" aria-hidden><rect x="1.5" y="1.5" width="9" height="9" fill={TOPIC} /></svg> Topic
          </li>
          <li className="muted">Size = papers mentioning it. Line weight = papers mentioning both.</li>
        </ul>
        <p className="muted small">
          {hover ? (
            <>
              <strong className="ink">{hover.label}</strong>, {hover.size} {hover.size === 1 ? "paper" : "papers"}. Click
              to filter the Papers table.
            </>
          ) : (
            "Click a node to filter the Papers table. Drag to rearrange, scroll to zoom."
          )}
        </p>
      </div>
      <div ref={wrapRef} className="graph-wrap">
        <ForceGraph2D
          ref={fgRef}
          graphData={data}
          width={width}
          height={560}
          backgroundColor="rgba(0,0,0,0)"
          cooldownTicks={150}
          onEngineStop={() => fgRef.current?.zoomToFit(300, 40)}
          linkColor={() => "rgba(28,27,25,0.16)"}
          linkWidth={(l: any) => Math.min(5, 0.4 + Math.sqrt(l.weight) * 0.55)}
          nodeLabel={() => ""}
          onNodeHover={(n: any) => setHover(n ?? null)}
          onNodeClick={(n: any) => onPick(n as GraphNode)}
          nodePointerAreaPaint={(n: any, color: string, ctx: CanvasRenderingContext2D) => {
            ctx.fillStyle = color;
            ctx.beginPath();
            ctx.arc(n.x, n.y, radius(n) + 3, 0, 2 * Math.PI);
            ctx.fill();
          }}
          nodeCanvasObject={(n: any, ctx: CanvasRenderingContext2D, scale: number) => {
            const node = n as SimNode & { x: number; y: number };
            const r = radius(node);
            const isHover = hover?.id === node.id;
            ctx.lineWidth = (isHover ? 2.5 : 1.5) / scale;
            if (node.type === "cluster") {
              ctx.fillStyle = TOPIC;
              ctx.fillRect(node.x - r, node.y - r, 2 * r, 2 * r);
              if (isHover) {
                ctx.strokeStyle = INK;
                ctx.strokeRect(node.x - r, node.y - r, 2 * r, 2 * r);
              }
            } else {
              ctx.beginPath();
              ctx.arc(node.x, node.y, r, 0, 2 * Math.PI);
              ctx.fillStyle = node.type === "method" ? ACCENT : PAPER;
              ctx.fill();
              if (node.type === "dataset" || isHover) {
                ctx.strokeStyle = INK;
                ctx.stroke();
              }
            }
            const fontSize = 11.5 / scale; // constant on-screen size at any zoom
            ctx.font = `${node.type === "cluster" ? "italic " : ""}${fontSize}px "IBM Plex Sans", sans-serif`;
            ctx.textBaseline = "middle";
            ctx.fillStyle = node.type === "cluster" ? "#4e4a43" : INK;
            ctx.fillText(node.label, node.x + r + 3 / scale, node.y);
          }}
        />
      </div>
    </div>
  );
}
