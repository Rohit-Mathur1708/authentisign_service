import { useState } from "react";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import {
  Trash2,
  GripVertical,
  Plus,
  ChevronUp,
  ChevronDown,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Bold,
  Italic,
} from "lucide-react";
import {
  LayoutBlock,
  LayoutBlockType,
  FOOTER_BLOCK_TYPES,
  newBlockId,
} from "./header-footer-presets";

interface FooterBuilderProps {
  blocks: LayoutBlock[];
  onChange: (blocks: LayoutBlock[]) => void;
  tenantLogoUrl?: string;
}

export default function FooterBuilder({
  blocks,
  onChange,
  tenantLogoUrl,
}: FooterBuilderProps) {
  const [showAdd, setShowAdd] = useState(false);

  const addBlock = (type: LayoutBlockType) => {
    const def = FOOTER_BLOCK_TYPES.find((b) => b.type === type);
    onChange([
      ...blocks,
      {
        id: newBlockId(),
        type,
        value: def?.defaultValue ?? "",
        align: "center",
        fontSize:
          type === "legal-note"
            ? 8
            : type === "divider" || type === "spacer"
              ? undefined
              : 9,
        bold: false,
        italic: type === "legal-note",
      } as LayoutBlock,
    ]);
    setShowAdd(false);
  };

  const updateBlock = (id: string, updates: Partial<LayoutBlock>) => {
    onChange(blocks.map((b) => (b.id === id ? { ...b, ...updates } : b)));
  };

  const removeBlock = (id: string) => {
    onChange(blocks.filter((b) => b.id !== id));
  };

  const moveBlock = (id: string, direction: -1 | 1) => {
    const idx = blocks.findIndex((b) => b.id === id);
    if (idx < 0) return;
    const newIdx = idx + direction;
    if (newIdx < 0 || newIdx >= blocks.length) return;
    const copy = [...blocks];
    [copy[idx], copy[newIdx]] = [copy[newIdx], copy[idx]];
    onChange(copy);
  };

  return (
    <div className="space-y-2">
      {blocks.length === 0 && (
        <p className="text-xs text-purple-300/40 py-2">
          No blocks yet. Add elements below.
        </p>
      )}

      {blocks.map((block, idx) => (
        <div
          key={block.id}
          className="rounded-lg border border-purple-500/10 bg-[#13112a] p-2 space-y-2"
        >
          {/* Block header */}
          <div className="flex items-center gap-1">
            <GripVertical className="h-3 w-3 text-purple-300/30 shrink-0" />
            <span className="text-[10px] font-medium uppercase tracking-wide text-purple-300/40 flex-1">
              {FOOTER_BLOCK_TYPES.find((t) => t.type === block.type)?.label ??
                block.type}
            </span>
            <button
              type="button"
              onClick={() => moveBlock(block.id, -1)}
              disabled={idx === 0}
              className="p-0.5 text-purple-300/40 hover:text-purple-200 disabled:opacity-20"
            >
              <ChevronUp className="h-3 w-3" />
            </button>
            <button
              type="button"
              onClick={() => moveBlock(block.id, 1)}
              disabled={idx === blocks.length - 1}
              className="p-0.5 text-purple-300/40 hover:text-purple-200 disabled:opacity-20"
            >
              <ChevronDown className="h-3 w-3" />
            </button>
            <button
              type="button"
              onClick={() => removeBlock(block.id)}
              className="p-0.5 text-red-400 hover:text-red-300"
            >
              <Trash2 className="h-3 w-3" />
            </button>
          </div>

          {/* Block content editor */}
          {block.type === "divider" || block.type === "spacer" ? (
            <div className="h-px bg-purple-500/20" />
          ) : block.type === "logo" ? (
            <div className="space-y-1">
              <div className="flex gap-1">
                <Input
                  value={block.imageUrl || ""}
                  onChange={(e) =>
                    updateBlock(block.id, { imageUrl: e.target.value })
                  }
                  placeholder="Logo URL or tenant logo"
                  className="text-xs flex-1"
                />
                {tenantLogoUrl && (
                  <button
                    type="button"
                    onClick={() =>
                      updateBlock(block.id, { imageUrl: tenantLogoUrl })
                    }
                    className="shrink-0 rounded border border-purple-500/20 px-2 py-1 text-[10px] text-purple-300 hover:bg-purple-500/10 hover:text-purple-200"
                    title="Use your tenant's configured logo"
                  >
                    Tenant Logo
                  </button>
                )}
              </div>
              <div className="flex gap-2">
                <Input
                  type="number"
                  value={String(block.imageWidth ?? 80)}
                  onChange={(e) =>
                    updateBlock(block.id, {
                      imageWidth: Math.min(
                        300,
                        Math.max(20, Number(e.target.value) || 80),
                      ),
                    })
                  }
                  className="text-xs w-20"
                  placeholder="Width"
                />
                <Input
                  type="number"
                  value={String(block.imageHeight ?? 28)}
                  onChange={(e) =>
                    updateBlock(block.id, {
                      imageHeight: Math.min(
                        100,
                        Math.max(10, Number(e.target.value) || 28),
                      ),
                    })
                  }
                  className="text-xs w-20"
                  placeholder="Height"
                />
              </div>
            </div>
          ) : block.type === "page-number" ? (
            <select
              value={block.value}
              onChange={(e) => updateBlock(block.id, { value: e.target.value })}
              className="block w-full rounded border border-purple-500/20 bg-[#0f0e22] px-2 py-1 text-xs text-purple-200"
            >
              <option value="page-of-total">Page X of Y</option>
              <option value="page-only">Page X</option>
              <option value="dash">— X —</option>
            </select>
          ) : (
            <input
              type="text"
              value={block.value}
              onChange={(e) => updateBlock(block.id, { value: e.target.value })}
              className="block w-full rounded border border-purple-500/20 bg-[#0f0e22] px-2 py-1 text-xs text-purple-200"
              placeholder={
                block.type === "company-name"
                  ? "Company name or {{tenant.name}}"
                  : block.type === "date"
                    ? "{{date}}"
                    : block.type === "legal-note"
                      ? "Legal disclaimer text..."
                      : "Text content..."
              }
            />
          )}

          {/* Style controls for non-divider/spacer blocks */}
          {block.type !== "divider" &&
            block.type !== "spacer" &&
            block.type !== "logo" && (
              <div className="flex items-center gap-1">
                {/* Alignment */}
                <button
                  type="button"
                  onClick={() => updateBlock(block.id, { align: "left" })}
                  className={`p-1 rounded ${block.align === "left" ? "bg-purple-500/20 text-purple-200" : "text-purple-300/40 hover:text-purple-200"}`}
                >
                  <AlignLeft className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  onClick={() => updateBlock(block.id, { align: "center" })}
                  className={`p-1 rounded ${block.align === "center" ? "bg-purple-500/20 text-purple-200" : "text-purple-300/40 hover:text-purple-200"}`}
                >
                  <AlignCenter className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  onClick={() => updateBlock(block.id, { align: "right" })}
                  className={`p-1 rounded ${block.align === "right" ? "bg-purple-500/20 text-purple-200" : "text-purple-300/40 hover:text-purple-200"}`}
                >
                  <AlignRight className="h-3 w-3" />
                </button>
                <div className="w-px h-4 bg-purple-500/10 mx-1" />
                {/* Bold */}
                <button
                  type="button"
                  onClick={() => updateBlock(block.id, { bold: !block.bold })}
                  className={`p-1 rounded ${block.bold ? "bg-purple-500/20 text-purple-200" : "text-purple-300/40 hover:text-purple-200"}`}
                >
                  <Bold className="h-3 w-3" />
                </button>
                {/* Italic */}
                <button
                  type="button"
                  onClick={() =>
                    updateBlock(block.id, { italic: !block.italic })
                  }
                  className={`p-1 rounded ${block.italic ? "bg-purple-500/20 text-purple-200" : "text-purple-300/40 hover:text-purple-200"}`}
                >
                  <Italic className="h-3 w-3" />
                </button>
                <div className="w-px h-4 bg-purple-500/10 mx-1" />
                {/* Font size */}
                <select
                  value={block.fontSize ?? 9}
                  onChange={(e) =>
                    updateBlock(block.id, {
                      fontSize: Number(e.target.value),
                    })
                  }
                  className="rounded border border-purple-500/20 bg-[#0f0e22] px-1 py-0.5 text-[10px] text-purple-200"
                >
                  {[7, 8, 9, 10, 11, 12, 14, 16].map((s) => (
                    <option key={s} value={s}>
                      {s}pt
                    </option>
                  ))}
                </select>
              </div>
            )}
        </div>
      ))}

      {/* Add block button */}
      <div className="relative">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => setShowAdd(!showAdd)}
          className="w-full border border-dashed border-purple-500/20 text-purple-300/50"
        >
          <Plus className="mr-1 h-3 w-3" /> Add Element
        </Button>

        {showAdd && (
          <div className="absolute left-0 right-0 top-full z-20 mt-1 rounded-lg border border-purple-500/20 bg-[#13112a] p-1 shadow-lg">
            {FOOTER_BLOCK_TYPES.map((bt) => (
              <button
                key={bt.type}
                type="button"
                onClick={() => addBlock(bt.type)}
                className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-xs text-purple-200 hover:bg-purple-500/10"
              >
                <span className="w-5 text-center text-sm">{bt.icon}</span>
                {bt.label}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
