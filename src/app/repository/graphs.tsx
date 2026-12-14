"use client";

import { useMemo, useRef, useState } from "react";
import {
  Background,
  Controls,
  Handle,
  MarkerType,
  Position,
  ReactFlow,
  type Node,
} from "@xyflow/react";
import { Minus, Plus, RotateCcw } from "lucide-react";
import {
  AtlasNetwork,
  type AtlasNetworkHandle,
} from "@/components/atlas-network";
import {
  architecture,
  fileId,
  folderOf,
  repositoryAtlas,
  type RepositoryGraph,
} from "@/lib/repository-graph";
import type { RepoFile } from "@/lib/repository";

type Props = {
  graph: RepositoryGraph;
  selected: RepoFile;
  focus: string | null;
  folder: string | null;
  choose: (id: string | null) => void;
};

export function RepositoryAtlas({ graph, selected, focus, choose }: Props) {
  const ref = useRef<AtlasNetworkHandle>(null);
  const [unavailable, setUnavailable] = useState(false);
  const extra = graph.ranked.indexOf(selected) >= 450 ? selected : null;
  const model = useMemo(() => repositoryAtlas(graph, extra), [graph, extra]);
  if (unavailable)
    return <p>Canvas unavailable. Use the architecture map or file list.</p>;
  return (
    <>
      <div className="repo-stage">
        <AtlasNetwork
          ref={ref}
          model={model}
          selectedId={focus}
          interactiveWheel
          onUnavailable={() => setUnavailable(true)}
          onSelect={(node) => choose(node?.id ?? null)}
        />
        <div className="repo-zoom">
          <button aria-label="Zoom in" onClick={() => ref.current?.zoom(1.25)}>
            <Plus size={16} />
          </button>
          <button aria-label="Zoom out" onClick={() => ref.current?.zoom(0.8)}>
            <Minus size={16} />
          </button>
          <button
            aria-label="Reset Atlas"
            onClick={() => {
              ref.current?.reset();
              choose(null);
            }}
          >
            <RotateCcw size={16} />
          </button>
        </div>
      </div>
      <p>
        Drag to rotate · Large dots are folders · Small dots are files
        {graph.ranked.length > 450 &&
          " · Showing the 450 most connected files plus your selection"}
      </p>
    </>
  );
}

const nodeTypes = {
  repository: ({ data }: { data: { label: React.ReactNode } }) => (
    <>
      {Object.values(Position).map((side) => (
        <Handle key={side} position={side} type="source" id={side} />
      ))}
      {Object.values(Position).map((side) => (
        <Handle
          key={"to-" + side}
          position={side}
          type="target"
          id={"to-" + side}
        />
      ))}
      {data.label}
    </>
  ),
};

export function ArchitectureMap({
  graph,
  selected,
  focus,
  folder,
  choose,
}: Props) {
  const { ids, edges, total, overview } = architecture(graph, folder, selected);
  const columns = Math.ceil(Math.sqrt(ids.length * 0.75));
  const nodes: Node<{ label: React.ReactNode }>[] = ids.map((id, index) => {
    const path = id.slice(5);
    const group = overview ? id : folderOf(path);
    const color = graph.colors.get(group)!;
    const label = overview
      ? id === "/"
        ? "Root"
        : id
      : path.slice(group === "/" ? 0 : group.length);
    const active = overview
      ? group === (folder ?? folderOf(selected.path)) && !!focus
      : fileId(selected.path) === id;
    const angle = (2 * Math.PI * index) / ids.length;
    return {
      id,
      type: "repository",
      ariaLabel: label,
      position:
        ids.length <= 9
          ? {
              x: Math.sin(angle) * Math.max(175, ids.length * 43),
              y: -Math.cos(angle) * Math.max(95, ids.length * 24),
            }
          : {
              x: (index % columns) * 228,
              y: Math.floor(index / columns) * 142,
            },
      data: {
        label: (
          <>
            <strong>{label}</strong>
            <small>
              {overview
                ? graph.groups.get(id)!.length + " files"
                : graph.byPath.get(path)!.imports.length + " imports"}
            </small>
          </>
        ),
      },
      style: {
        background: active ? "#373159" : "#1a1e35",
        borderColor: color,
        color,
        width: 166,
        borderRadius: 10,
      },
    };
  });
  const positions = new Map(nodes.map((node) => [node.id, node.position]));
  const links = edges.map(({ source, target, count }, index) => {
    const from = positions.get(source)!;
    const to = positions.get(target)!;
    const dx = to.x - from.x,
      dy = to.y - from.y;
    const horizontal = Math.abs(dx) > Math.abs(dy) * 2;
    return {
      sourceHandle: horizontal
        ? dx > 0
          ? "right"
          : "left"
        : dy > 0
          ? "bottom"
          : "top",
      targetHandle:
        "to-" +
        (horizontal ? (dx > 0 ? "left" : "right") : dy > 0 ? "top" : "bottom"),
      id: String(index),
      source,
      target,
      label: count > 1 ? count : undefined,
      markerEnd: {
        type: MarkerType.ArrowClosed,
        color: "#b5bde3",
        width: 18,
        height: 18,
      },
      style: { stroke: "#929ec7", strokeWidth: 1.6 },
      labelStyle: { fill: "#f0effa" },
      labelBgStyle: { fill: "#363053" },
    };
  });
  return (
    <>
      <div className="repo-stage">
        <ReactFlow
          key={JSON.stringify([folder, ids])}
          nodeTypes={nodeTypes}
          nodes={nodes}
          edges={links}
          fitView
          minZoom={0.1}
          fitViewOptions={{ padding: 0.18, maxZoom: 1.25 }}
          nodesDraggable={false}
          nodesConnectable={false}
          elementsSelectable={false}
          onNodeClick={(_, node) => choose(node.id)}
        >
          <Background color="#353954" gap={20} />
          <Controls showInteractive={false} />
        </ReactFlow>
      </div>
      <p>
        {overview
          ? "Select a folder to see its files."
          : "Select a file to inspect its source."}
        {links.length
          ? " Arrows point to imported " + (overview ? "folders." : "files.")
          : " No imports detected between these nodes."}
        {total > ids.length &&
          " Showing " +
            ids.length +
            " of " +
            total +
            " nodes by connectivity and selection."}
      </p>
    </>
  );
}
