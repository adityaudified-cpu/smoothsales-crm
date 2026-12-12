"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowDownToLine, Eye, FileText, Search, Trash2, UploadCloud, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { LeadsPageHeader } from "@/components/leads/leads-page-header";
import { DOC_ICON, DocumentPreview, downloadDocument, fileSize, previewable } from "@/components/leads/detail/lead-documents-card";
import { PanelError, ago, stamp } from "@/components/leads/detail/lead-detail-ui";
import { customersApi, documentsApi } from "@/lib/api/customers";
import { encodeLeadId } from "@/lib/lead-id-codec";
import { cn } from "@/lib/utils";

const MAX_SIZE = 10 * 1024 * 1024;
const CATEGORIES = ["Quotation", "Agreement", "KYC", "Receipt", "Floor plan", "Photo", "Voice note", "Other"];
const SORTS = { newest: "Newest first", oldest: "Oldest first", name: "Name A–Z", size: "Largest first" };

/** Finds a lead by name, phone or company on the server. */
function LeadPicker({ value, onChange }) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);
  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) { setResults([]); return undefined; }
    setSearching(true);
    const t = setTimeout(() => {
      customersApi.search(q, { size: 8 })
        .then((r) => setResults(r.items || []))
        .catch(() => setResults([]))
        .finally(() => setSearching(false));
    }, 250);
    return () => clearTimeout(t);
  }, [query]);

  if (value) {
    return (
      <div className="flex h-9 items-center justify-between gap-2 rounded-md border border-input bg-background px-3 text-[13px]">
        <span className="truncate">{value.name}{value.phone && <span className="text-muted-foreground"> · {value.phone}</span>}</span>
        <Button type="button" size="icon" variant="ghost" className="h-7 w-7" onClick={() => onChange(null)} aria-label="Choose another lead"><X className="h-3.5 w-3.5" aria-hidden /></Button>
      </div>
    );
  }
  return (
    <div className="relative">
      <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" aria-hidden />
      <Input id="doc-lead" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search name, phone or company" className="h-9 pl-8 text-[13px]"
        role="combobox" aria-expanded={results.length > 0} aria-controls="doc-lead-results" autoComplete="off" />
      {query.trim().length >= 2 && (
        <ul id="doc-lead-results" role="listbox" className="absolute z-20 mt-1 max-h-64 w-full overflow-auto rounded-md border border-border bg-popover p-1 shadow-overlay">
          {searching && <li className="px-2 py-1.5 text-xs text-muted-foreground">Searching…</li>}
          {!searching && results.length === 0 && <li className="px-2 py-1.5 text-xs text-muted-foreground">No lead matches “{query.trim()}”.</li>}
          {results.map((c) => {
            const name = c.fullName || `${c.firstName || ""} ${c.lastName || ""}`.trim() || "Unnamed lead";
            return (
              <li key={c.id} role="option" aria-selected={false}>
                <button type="button" onClick={() => { onChange({ id: String(c.id), name, phone: c.phone }); setQuery(""); }}
                  className="flex w-full flex-col items-start rounded-sm px-2 py-1.5 text-left hover:bg-accent focus-visible:bg-accent focus-visible:outline-none">
                  <span className="text-[13px] text-foreground">{name}</span>
                  <span className="text-[11px] text-muted-foreground">{[c.phone, c.company].filter(Boolean).join(" · ")}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export default function LeadDocumentsPage() {
  const [documents, setDocuments] = useState([]);
  const [state, setState] = useState("loading");
  const [error, setError] = useState("");
  const [lead, setLead] = useState(null);
  const [category, setCategory] = useState("Quotation");
  const [pendingFiles, setPendingFiles] = useState([]);
  const [dragOver, setDragOver] = useState(false);
  const [busy, setBusy] = useState(false);
  const [query, setQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [sort, setSort] = useState("newest");
  const [preview, setPreview] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const inputRef = useRef(null);

  const load = useCallback(async () => {
    try {
      const res = await documentsApi.list();
      setDocuments(Array.isArray(res) ? res : res?.content || []);
      setState("ready");
    } catch (e) {
      setError(e?.message || "Could not load documents");
      setState("error");
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  const queueFiles = (fileList) => {
    const files = [...(fileList || [])];
    const tooLarge = files.filter((f) => f.size > MAX_SIZE);
    if (tooLarge.length) toast.error(`${tooLarge.length} file${tooLarge.length === 1 ? "" : "s"} skipped`, { description: "Files can be at most 10 MB." });
    setPendingFiles((current) => [...current, ...files.filter((f) => f.size > 0 && f.size <= MAX_SIZE)]);
  };

  const upload = async () => {
    if (!lead) return toast.error("Choose the lead these files belong to");
    if (!pendingFiles.length) return toast.error("Add at least one file");
    setBusy(true);
    let saved = 0;
    const failed = [];
    for (const file of pendingFiles) {
      try {
        await documentsApi.upload(lead.id, file, { category });
        saved += 1;
      } catch (e) {
        failed.push(file);
        toast.error(`${file.name} was not uploaded`, { description: e?.message });
      }
    }
    setPendingFiles(failed);
    setBusy(false);
    if (saved) {
      toast.success(`${saved} file${saved === 1 ? "" : "s"} attached to ${lead.name}`);
      await load();
    }
  };

  const remove = async () => {
    const doc = confirm;
    setConfirm(null);
    try {
      await documentsApi.remove(doc.id);
      setDocuments((current) => current.filter((d) => d.id !== doc.id));
      toast.success(`${doc.fileName} deleted`);
    } catch (e) {
      toast.error("Could not delete", { description: e?.message });
    }
  };

  const counts = useMemo(() => documents.reduce((acc, d) => {
    const key = d.category || "Other";
    acc[key] = (acc[key] || 0) + 1;
    return acc;
  }, {}), [documents]);
  const categories = useMemo(() => ["All", ...new Set([...CATEGORIES, ...Object.keys(counts)])], [counts]);

  const visible = useMemo(() => {
    const q = query.toLowerCase().trim();
    const list = documents.filter((d) => (categoryFilter === "All" || (d.category || "Other") === categoryFilter)
      && `${d.fileName} ${d.customerName || ""} ${d.uploadedByName || ""}`.toLowerCase().includes(q));
    const sorters = {
      newest: (a, b) => new Date(b.createdAt) - new Date(a.createdAt),
      oldest: (a, b) => new Date(a.createdAt) - new Date(b.createdAt),
      name: (a, b) => a.fileName.localeCompare(b.fileName),
      size: (a, b) => (b.fileSizeBytes || 0) - (a.fileSizeBytes || 0),
    };
    return [...list].sort(sorters[sort]);
  }, [documents, query, categoryFilter, sort]);

  return (
    <div className="flex w-full flex-col gap-4 pb-10">
      <LeadsPageHeader icon={FileText} title="Lead documents" subtitle="Quotes, agreements, KYC and photos attached to your leads.">
        {state === "ready" && <span className="rounded-md border border-border px-2 py-1 text-[11px] tabular-nums text-muted-foreground">{documents.length} file{documents.length === 1 ? "" : "s"}</span>}
      </LeadsPageHeader>

      <section aria-label="Upload documents" className="grid gap-4 rounded-lg border border-border bg-card p-4 lg:grid-cols-[minmax(240px,1fr)_minmax(280px,1.4fr)]">
        <div className="space-y-3">
          <div className="space-y-1">
            <Label htmlFor="doc-lead" className="text-xs">Lead</Label>
            <LeadPicker value={lead} onChange={setLead} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="doc-category" className="text-xs">Type</Label>
            <Select value={category} onValueChange={setCategory}>
              <SelectTrigger id="doc-category" className="h-9 text-[13px]"><SelectValue /></SelectTrigger>
              <SelectContent>{CATEGORIES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
            </Select>
          </div>
        </div>
        <div className="flex flex-col gap-2">
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => { e.preventDefault(); setDragOver(false); queueFiles(e.dataTransfer.files); }}
            className={cn(
              "flex min-h-[112px] flex-1 flex-col items-center justify-center rounded-md border-2 border-dashed p-4 text-center transition-colors",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              dragOver ? "border-primary bg-accent" : "border-border hover:border-primary/60",
            )}
          >
            <UploadCloud className="mb-1 h-6 w-6 text-muted-foreground" aria-hidden />
            <span className="text-[13px] text-muted-foreground">Drop files here or <span className="font-medium text-primary">browse</span></span>
            <span className="text-[11px] text-muted-foreground">PDF, images, Office files, audio · up to 10 MB each</span>
          </button>
          <input ref={inputRef} type="file" multiple className="sr-only" tabIndex={-1} aria-hidden onChange={(e) => { queueFiles(e.target.files); e.target.value = ""; }} />
          {pendingFiles.length > 0 && (
            <ul className="flex flex-wrap gap-1.5" aria-label="Files to upload">
              {pendingFiles.map((file, index) => (
                <li key={`${file.name}-${index}`} className="inline-flex items-center gap-1 rounded-sm border border-border bg-muted/40 py-0.5 pl-2 pr-0.5 text-[11px]">
                  {file.name}<span className="text-muted-foreground">{fileSize(file.size)}</span>
                  <Button type="button" size="icon" variant="ghost" className="h-6 w-6" aria-label={`Remove ${file.name}`}
                    onClick={() => setPendingFiles((current) => current.filter((_, i) => i !== index))}><X className="h-3 w-3" aria-hidden /></Button>
                </li>
              ))}
            </ul>
          )}
          <Button type="button" size="sm" className="h-9 gap-1.5 self-end" disabled={busy || !lead || !pendingFiles.length} onClick={upload}>
            <UploadCloud className="h-4 w-4" aria-hidden />
            {busy ? "Uploading…" : `Upload${pendingFiles.length ? ` ${pendingFiles.length}` : ""} file${pendingFiles.length === 1 ? "" : "s"}`}
          </Button>
        </div>
      </section>

      <section aria-label="Documents" className="overflow-hidden rounded-lg border border-border bg-card">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-3">
          <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Filter by type">
            {categories.map((value) => {
              const count = value === "All" ? documents.length : counts[value] || 0;
              if (value !== "All" && !count && categoryFilter !== value) return null;
              return (
                <button key={value} type="button" role="tab" aria-selected={categoryFilter === value} onClick={() => setCategoryFilter(value)}
                  className={cn("h-7 rounded-md border px-2.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    categoryFilter === value ? "border-primary bg-primary text-primary-foreground" : "border-border hover:bg-muted")}>
                  {value} <span className="tabular-nums opacity-80">{count}</span>
                </button>
              );
            })}
          </div>
          <div className="flex w-full items-center gap-2 sm:w-auto">
            <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search file, lead or uploader" aria-label="Search documents" className="h-8 w-full text-xs sm:w-60" />
            <Select value={sort} onValueChange={setSort}>
              <SelectTrigger className="h-8 w-[140px] text-xs" aria-label="Sort documents"><SelectValue /></SelectTrigger>
              <SelectContent>{Object.entries(SORTS).map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}</SelectContent>
            </Select>
          </div>
        </div>

        {state === "loading" && <div className="space-y-2 p-4">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-12 w-full" />)}</div>}
        {state === "error" && <div className="p-4"><PanelError message={error} onRetry={load} /></div>}
        {state === "ready" && visible.length === 0 && (
          <p className="p-10 text-center text-[13px] text-muted-foreground">
            {query || categoryFilter !== "All" ? "No documents match these filters." : "No documents yet. Pick a lead above and upload a file, or attach one from the lead's page."}
          </p>
        )}
        {state === "ready" && visible.length > 0 && (
          <ul className="divide-y divide-border">
            {visible.map((doc) => {
              const Icon = DOC_ICON[doc.fileType] || FileText;
              return (
                <li key={doc.id} className="flex flex-wrap items-center gap-3 px-4 py-2.5">
                  <Icon className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                  <div className="min-w-[180px] flex-1">
                    <p className="truncate text-[13px] font-medium text-foreground" title={doc.fileName}>{doc.fileName}</p>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                      {[doc.category || "Other", fileSize(doc.fileSizeBytes), doc.uploadedByName].filter(Boolean).join(" · ")} · <time dateTime={doc.createdAt} title={stamp(doc.createdAt)}>{ago(doc.createdAt)}</time>
                    </p>
                  </div>
                  {doc.customerId && (
                    <Link href={`/leads/active/${encodeLeadId(doc.customerId)}`}
                      className="max-w-[220px] truncate rounded-sm border border-border bg-muted/40 px-2 py-0.5 text-xs hover:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                      {doc.customerName || "Open lead"}
                    </Link>
                  )}
                  <div className="flex items-center">
                    {previewable(doc) && (
                      <Button variant="ghost" size="icon" className="h-8 w-8" aria-label={`View ${doc.fileName}`} onClick={() => setPreview(doc)}><Eye className="h-4 w-4" aria-hidden /></Button>
                    )}
                    <Button variant="ghost" size="icon" className="h-8 w-8" aria-label={`Download ${doc.fileName}`} onClick={() => downloadDocument(doc)}><ArrowDownToLine className="h-4 w-4" aria-hidden /></Button>
                    <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-destructive" aria-label={`Delete ${doc.fileName}`} onClick={() => setConfirm(doc)}><Trash2 className="h-4 w-4" aria-hidden /></Button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <DocumentPreview doc={preview} onClose={() => setPreview(null)} />
      <AlertDialog open={Boolean(confirm)} onOpenChange={(o) => !o && setConfirm(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {confirm?.fileName}?</AlertDialogTitle>
            <AlertDialogDescription>The file is removed for everyone on the team. This cannot be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep it</AlertDialogCancel>
            <AlertDialogAction onClick={remove} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
