import { useCallback, useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, RotateCcw, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable-client";
import { isAdminQuery } from "@/lib/queries";
import { MAX_REPLACEMENT, SKIP_SELECTOR, applyReplacement, isEditableWording, normalizeText } from "@/lib/site-text";

type Overrides = Map<string, string>;
const siteTextsQuery = {
  queryKey: ["site-texts"],
  queryFn: async (): Promise<Overrides> => {
    const { data, error } = await supabase.from("site_texts").select("original,replacement");
    if (error) throw error;
    return new Map(data.map((r) => [r.original, r.replacement]));
  },
  staleTime: 60_000,
};

// Original wording of every text node we have changed, and the value we last wrote into it.
const originals = new WeakMap<Text, string>();
const applied = new WeakMap<Text, string>();

function isSkipped(node: Node): boolean {
  const parent = node.parentElement;
  return !parent || !!parent.closest(SKIP_SELECTOR);
}

/** The text node's wording before any override, tracking changes the app itself makes. */
function originalOf(node: Text): string {
  const current = node.nodeValue ?? "";
  if (applied.get(node) !== current) {
    originals.set(node, current);
    applied.delete(node);
  }
  return originals.get(node) ?? current;
}

function applyTo(node: Text, overrides: Overrides) {
  if (isSkipped(node)) return;
  const original = originalOf(node);
  if (!isEditableWording(original)) return;
  const replacement = overrides.get(normalizeText(original));
  const next = replacement === undefined ? original : applyReplacement(original, replacement);
  if (node.nodeValue !== next) {
    node.nodeValue = next;
  }
  if (replacement === undefined) applied.delete(node);
  else applied.set(node, next);
}

function applyWithin(root: Node, overrides: Overrides) {
  if (root.nodeType === Node.TEXT_NODE) return applyTo(root as Text, overrides);
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) applyTo(n as Text, overrides);
}

/** The text node the admin tapped: the first editable text inside the tapped element or its ancestors. */
function findTextNode(target: Element): Text | null {
  for (let el: Element | null = target; el && el !== document.body; el = el.parentElement) {
    if (el.closest(SKIP_SELECTOR)) return null;
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const t = n as Text;
      if (!isSkipped(t) && isEditableWording(originalOf(t))) return t;
    }
  }
  return null;
}

type Editing = { original: string; value: string; rect: DOMRect };

export function SiteTextEditor() {
  const queryClient = useQueryClient();
  const { data: overrides } = useQuery(siteTextsQuery);
  const { data: session } = lovable.auth.useSession();
  const uid = session?.user.id;
  const { data: isAdmin = false } = useQuery({ ...isAdminQuery(uid ?? ""), enabled: !!uid });
  const canEdit = !!uid && isAdmin;
  const [editMode, setEditMode] = useState(false);
  const [editing, setEditing] = useState<Editing | null>(null);
  const [listOpen, setListOpen] = useState(false);
  const overridesRef = useRef<Overrides>(new Map());

  // Apply the saved wording to the page, and keep it applied as pages and components change.
  useEffect(() => {
    const map = overrides ?? new Map<string, string>();
    overridesRef.current = map;
    applyWithin(document.body, map);
    const observer = new MutationObserver((records) => {
      for (const r of records) {
        if (r.type === "characterData") applyTo(r.target as Text, overridesRef.current);
        else r.addedNodes.forEach((n) => applyWithin(n, overridesRef.current));
      }
    });
    observer.observe(document.body, { childList: true, subtree: true, characterData: true });
    return () => observer.disconnect();
  }, [overrides]);

  useEffect(() => {
    if (!canEdit) setEditMode(false);
  }, [canEdit]);

  // In edit mode, a tap on any wording opens the editor instead of following links or buttons.
  useEffect(() => {
    if (!editMode) return;
    document.documentElement.classList.add("site-text-editing");
    const inEditorUi = (e: Event) => e.target instanceof Element && !!e.target.closest("[data-site-text-ui]");
    const block = (e: Event) => {
      if (inEditorUi(e)) return;
      e.preventDefault();
      e.stopPropagation();
    };
    const onClick = (e: MouseEvent) => {
      if (inEditorUi(e)) return;
      e.preventDefault();
      e.stopPropagation();
      if (!(e.target instanceof Element)) return;
      const node = findTextNode(e.target);
      if (!node?.parentElement) {
        toast.message("This item can't be edited", { description: "Figures, prices and account records stay unchanged." });
        return;
      }
      const original = normalizeText(originalOf(node));
      setEditing({ original, value: overridesRef.current.get(original) ?? original, rect: node.parentElement.getBoundingClientRect() });
    };
    window.addEventListener("click", onClick, true);
    for (const type of ["pointerdown", "mousedown", "touchstart", "submit"] as const) window.addEventListener(type, block, true);
    return () => {
      document.documentElement.classList.remove("site-text-editing");
      window.removeEventListener("click", onClick, true);
      for (const type of ["pointerdown", "mousedown", "touchstart", "submit"] as const) window.removeEventListener(type, block, true);
    };
  }, [editMode]);

  const refresh = useCallback(() => void queryClient.invalidateQueries({ queryKey: ["site-texts"] }), [queryClient]);
  const save = useMutation({
    mutationFn: async (input: { original: string; value: string }) => {
      const { error } = await supabase.rpc("set_site_text", { _original: input.original, _replacement: input.value });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Wording saved");
      setEditing(null);
      refresh();
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const restore = useMutation({
    mutationFn: async (original: string | null) => {
      const { error } = await supabase.rpc("reset_site_text", original === null ? undefined : { _original: original });
      if (error) throw error;
    },
    onSuccess: (_d, original) => {
      toast.success(original === null ? "All original wording restored" : "Original wording restored");
      setEditing(null);
      refresh();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  if (!canEdit) return null;
  const edits = [...(overrides ?? new Map<string, string>()).entries()];

  return (
    <div data-site-text-ui>
      <div className="fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom))] left-3 z-[60] flex gap-2 lg:bottom-4">
        <Button size="sm" variant={editMode ? "default" : "outline"} className="min-h-11 shadow-card" aria-pressed={editMode} onClick={() => { setEditMode((v) => !v); setEditing(null); }}>
          <Pencil />
          {editMode ? "Done editing" : "Edit text"}
        </Button>
        {editMode && (
          <Button size="sm" variant="outline" className="min-h-11 bg-background shadow-card" onClick={() => setListOpen((v) => !v)}>
            Edited ({edits.length})
          </Button>
        )}
      </div>

      {editMode && !editing && !listOpen && (
        <p className="pointer-events-none fixed inset-x-3 bottom-[calc(9rem+env(safe-area-inset-bottom))] z-[60] mx-auto max-w-md lg:bottom-16 rounded-md border bg-background/95 px-3 py-2 text-center text-xs text-muted-foreground shadow-card">
          Tap any wording to change it. Figures, prices and records can't be edited.
        </p>
      )}

      {editing && (
        <EditPanel
          editing={editing}
          hasOverride={overridesRef.current.has(editing.original)}
          busy={save.isPending || restore.isPending}
          onChange={(value) => setEditing({ ...editing, value })}
          onCancel={() => setEditing(null)}
          onSave={() => {
            if (!editing.value.trim()) {
              toast.error("The wording can't be empty");
              return;
            }
            save.mutate({ original: editing.original, value: editing.value.trim() });
          }}
          onRestore={() => restore.mutate(editing.original)}
        />
      )}

      {listOpen && editMode && (
        <div className="fixed inset-x-3 bottom-[calc(9rem+env(safe-area-inset-bottom))] z-[60] mx-auto max-h-[60vh] max-w-lg overflow-auto rounded-lg border bg-popover p-4 text-popover-foreground shadow-card lg:bottom-16 lg:left-3 lg:right-auto lg:w-[28rem]">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold">Edited wording</h2>
            <Button size="icon" variant="ghost" aria-label="Close edited wording" onClick={() => setListOpen(false)}><X /></Button>
          </div>
          {!edits.length && <p className="text-sm text-muted-foreground">Nothing has been changed yet.</p>}
          <ul className="space-y-3">
            {edits.map(([original, replacement]) => (
              <li key={original} className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2 rounded-md border p-2 text-xs">
                <div className="min-w-0">
                  <p className="break-words text-muted-foreground line-through">{original}</p>
                  <p className="mt-1 break-words">{replacement}</p>
                </div>
                <Button size="sm" variant="outline" disabled={restore.isPending} onClick={() => restore.mutate(original)}>
                  <RotateCcw />
                  Restore
                </Button>
              </li>
            ))}
          </ul>
          {edits.length > 1 && (
            <Button className="mt-4 w-full" variant="destructive" disabled={restore.isPending} onClick={() => { if (window.confirm("Restore all original wording across the website?")) restore.mutate(null); }}>
              Restore all original wording
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

function EditPanel(props: {
  editing: Editing;
  hasOverride: boolean;
  busy: boolean;
  onChange: (v: string) => void;
  onCancel: () => void;
  onSave: () => void;
  onRestore: () => void;
}) {
  const { editing, hasOverride, busy } = props;
  // Below the tapped text on desktop, kept on screen; a bottom sheet on phones.
  const top = Math.min(Math.max(editing.rect.bottom + 8, 8), window.innerHeight - 260);
  const left = Math.min(Math.max(editing.rect.left, 8), window.innerWidth - 360);
  return (
    <div
      role="dialog"
      aria-label="Edit wording"
      className="fixed inset-x-0 bottom-0 z-[70] rounded-t-xl border bg-popover p-4 text-popover-foreground shadow-card sm:inset-x-auto sm:bottom-auto sm:w-[22rem] sm:rounded-lg"
      style={typeof window !== "undefined" && window.innerWidth >= 640 ? { top, left } : undefined}
    >
      <p className="mb-2 text-xs text-muted-foreground">Original: <span className="break-words text-foreground">{editing.original}</span></p>
      <Textarea
        autoFocus
        aria-label="New wording"
        value={editing.value}
        maxLength={MAX_REPLACEMENT}
        rows={3}
        onChange={(e) => props.onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Escape") props.onCancel();
          if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) props.onSave();
        }}
      />
      <div className="mt-3 flex flex-wrap gap-2">
        <Button size="sm" disabled={busy} onClick={props.onSave}>Save</Button>
        <Button size="sm" variant="outline" disabled={busy} onClick={props.onCancel}>Cancel</Button>
        {hasOverride && (
          <Button size="sm" variant="ghost" disabled={busy} onClick={props.onRestore}>
            <RotateCcw />
            Restore original
          </Button>
        )}
      </div>
    </div>
  );
}
