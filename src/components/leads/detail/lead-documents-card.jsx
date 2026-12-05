"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Download, Eye, FileAudio, FileImage, FileText, Mic, Paperclip, Square, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { documentsApi } from "@/lib/api/customers";
import { cn } from "@/lib/utils";
import { Panel, PanelError, ago, announceLeadUpdated } from "./lead-detail-ui";

const CATEGORIES = ["Quotation", "Agreement", "KYC", "Receipt", "Floor plan", "Photo", "Voice note", "Other"];
const MAX_BYTES = 10 * 1024 * 1024;
const MAX_VOICE_SECONDS = 300;

const size = (bytes) => {
  const n = Number(bytes) || 0;
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${Math.round(n / 1024)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
};
export const DOC_ICON = { IMAGE: FileImage, AUDIO: FileAudio };
export const previewable = (doc) => ["IMAGE", "PDF", "AUDIO", "VIDEO"].includes(doc?.fileType);
export const fileSize = size;
const ICON = DOC_ICON;
const clock = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

/** Downloads a stored document under its own name. */
export async function downloadDocument(doc) {
  try {
    const blob = await documentsApi.content(doc.id);
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = doc.fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch (e) {
    toast.error("Could not download", { description: e?.message });
  }
}

/** Shows an image, PDF, audio or video document; `doc` null closes it. */
export function DocumentPreview({ doc, onClose }) {
  const [view, setView] = useState({ url: null, error: null });
  useEffect(() => {
    if (!doc) return undefined;
    let url = null;
    let cancelled = false;
    setView({ url: null, error: null });
    documentsApi.content(doc.id)
      .then((blob) => {
        if (cancelled) return;
        url = URL.createObjectURL(blob);
        setView({ url, error: null });
      })
      .catch((e) => !cancelled && setView({ url: null, error: e?.message || "Could not open the file" }));
    return () => { cancelled = true; if (url) URL.revokeObjectURL(url); };
  }, [doc]);

  return (
    <Dialog open={Boolean(doc)} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle className="truncate pr-6">{doc?.fileName}</DialogTitle>
          <DialogDescription>{[doc?.category, size(doc?.fileSizeBytes), doc?.customerName, doc?.uploadedByName].filter(Boolean).join(" · ")}</DialogDescription>
        </DialogHeader>
        <div className="flex min-h-[200px] items-center justify-center rounded-md border border-border bg-muted/30">
          {view.error && <PanelError message={view.error} />}
          {!view.error && !view.url && <Skeleton className="h-[300px] w-full" />}
          {view.url && doc?.fileType === "IMAGE" && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={view.url} alt={doc.fileName} className="max-h-[70vh] w-auto object-contain" />
          )}
          {view.url && doc?.fileType === "PDF" && <iframe src={view.url} title={doc.fileName} className="h-[70vh] w-full rounded-md" />}
          {view.url && doc?.fileType === "AUDIO" && <audio src={view.url} controls autoPlay className="w-full max-w-md" />}
          {view.url && doc?.fileType === "VIDEO" && <video src={view.url} controls className="max-h-[70vh] w-full" />}
        </div>
        {doc && (
          <div className="flex justify-end">
            <Button size="sm" variant="outline" className="h-8 gap-1.5" onClick={() => downloadDocument(doc)}>
              <Download className="h-3.5 w-3.5" aria-hidden />Download
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

/** Files attached to the lead, stored by the CRM so the whole team sees them. */
export function LeadDocumentsCard({ customerId, leadName }) {
  const [docs, setDocs] = useState([]);
  const [state, setState] = useState("loading");
  const [error, setError] = useState("");
  const [category, setCategory] = useState("Quotation");
  const [uploading, setUploading] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [preview, setPreview] = useState(null); // { doc, url, error }
  const [confirm, setConfirm] = useState(null);
  const [recording, setRecording] = useState(false);
  const [recordSecs, setRecordSecs] = useState(0);
  const fileRef = useRef(null);
  const recorderRef = useRef(null);
  const timerRef = useRef(null);

  const load = useCallback(async () => {
    try {
      const res = await documentsApi.forCustomer(customerId);
      setDocs(Array.isArray(res) ? res : res?.content || []);
      setState("ready");
    } catch (e) {
      setError(e?.message || "Could not load documents");
      setState("error");
    }
  }, [customerId]);
  useEffect(() => { load(); }, [load]);

  const uploadFiles = async (fileList, cat = category) => {
    const files = [...(fileList || [])];
    const ok = files.filter((f) => {
      if (f.size > MAX_BYTES) { toast.error(`${f.name} is over 10 MB`); return false; }
      if (!f.size) { toast.error(`${f.name} is empty`); return false; }
      return true;
    });
    if (!ok.length) return;
    setUploading(ok.length);
    let saved = 0;
    for (const f of ok) {
      try {
        await documentsApi.upload(customerId, f, { category: cat });
        saved += 1;
      } catch (e) {
        toast.error(`${f.name} was not uploaded`, { description: e?.message });
      }
      setUploading((n) => n - 1);
    }
    if (saved) {
      toast.success(saved === 1 ? "File attached" : `${saved} files attached`);
      await load();
      announceLeadUpdated({ id: customerId });
    }
  };

  const openPreview = (doc) => setPreview(doc);
  const download = downloadDocument;

  const remove = async () => {
    const doc = confirm;
    setConfirm(null);
    try {
      await documentsApi.remove(doc.id);
      setDocs((d) => d.filter((x) => x.id !== doc.id));
      toast.success(`${doc.fileName} deleted`);
      announceLeadUpdated({ id: customerId });
    } catch (e) {
      toast.error("Could not delete", { description: e?.message });
    }
  };

  // ── Voice note ──
  const stopRecording = () => {
    if (recorderRef.current?.state === "recording") recorderRef.current.stop();
  };
  const startRecording = async () => {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      toast.error("This browser cannot record audio");
      return;
    }
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      toast.error("Microphone access is blocked", { description: "Allow the microphone for this site in the browser's address bar." });
      return;
    }
    const chunks = [];
    const recorder = new MediaRecorder(stream);
    const started = Date.now();
    recorder.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
    recorder.onstop = () => {
      stream.getTracks().forEach((t) => t.stop());
      clearInterval(timerRef.current);
      setRecording(false);
      const blob = new Blob(chunks, { type: recorder.mimeType || "audio/webm" });
      if (!blob.size) { toast.error("Nothing was recorded"); return; }
      const ext = (blob.type.split("/")[1] || "webm").split(";")[0];
      const stampName = new Date().toISOString().slice(0, 16).replace(/\D/g, ""); // digits only (a bracketed dash-colon-T class here is read by Tailwind as CSS and breaks dev)
      const safeName = String(leadName || "lead").replace(/[^\w]+/g, "_").slice(0, 40);
      uploadFiles([new File([blob], `Voice_${safeName}_${stampName}.${ext}`, { type: blob.type })], "Voice note");
    };
    recorderRef.current = recorder;
    recorder.start();
    setRecordSecs(0);
    setRecording(true);
    timerRef.current = setInterval(() => {
      const secs = Math.round((Date.now() - started) / 1000);
      setRecordSecs(secs);
      if (secs >= MAX_VOICE_SECONDS) stopRecording();
    }, 500);
  };
  useEffect(() => () => {
    clearInterval(timerRef.current);
    if (recorderRef.current?.state === "recording") recorderRef.current.stop();
  }, []);

  return (
    <Panel title={`Documents${docs.length ? ` · ${docs.length}` : ""}`} icon={Paperclip}>
      {state === "loading" && <div className="space-y-2"><Skeleton className="h-10 w-full" /><Skeleton className="h-10 w-full" /></div>}
      {state === "error" && <PanelError message={error} onRetry={load} />}

      {state === "ready" && (
        <div
          onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => { e.preventDefault(); setDragging(false); uploadFiles(e.dataTransfer.files); }}
          className={cn("space-y-3 rounded-md transition-colors", dragging && "bg-accent/60 outline-dashed outline-2 outline-offset-4 outline-primary")}
        >
          {docs.length === 0 ? (
            <p className="text-[13px] text-muted-foreground">Quotes, agreements, KYC and photos for this lead. Drop files here or upload below.</p>
          ) : (
            <ul className="space-y-1.5">
              {docs.map((doc) => {
                const Icon = ICON[doc.fileType] || FileText;
                return (
                  <li key={doc.id} className="flex items-center gap-2 rounded-md border border-border p-2">
                    <Icon className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-medium text-foreground" title={doc.fileName}>{doc.fileName}</p>
                      <p className="truncate text-[11px] text-muted-foreground">
                        {[doc.category, size(doc.fileSizeBytes), doc.uploadedByName, ago(doc.createdAt)].filter(Boolean).join(" · ")}
                      </p>
                    </div>
                    <div className="flex shrink-0">
                      {previewable(doc) && (
                        <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => openPreview(doc)} aria-label={`View ${doc.fileName}`}>
                          <Eye className="h-4 w-4" aria-hidden />
                        </Button>
                      )}
                      <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => download(doc)} aria-label={`Download ${doc.fileName}`}>
                        <Download className="h-4 w-4" aria-hidden />
                      </Button>
                      <Button size="icon" variant="ghost" className="h-8 w-8 text-muted-foreground hover:text-destructive" onClick={() => setConfirm(doc)} aria-label={`Delete ${doc.fileName}`}>
                        <Trash2 className="h-4 w-4" aria-hidden />
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <Select value={category} onValueChange={setCategory}>
              <SelectTrigger className="h-8 w-[130px] text-xs" aria-label="Document type"><SelectValue /></SelectTrigger>
              <SelectContent>{CATEGORIES.filter((c) => c !== "Voice note").map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
            </Select>
            <input ref={fileRef} type="file" multiple className="sr-only" tabIndex={-1} aria-hidden
              onChange={(e) => { uploadFiles(e.target.files); e.target.value = ""; }} />
            <Button size="sm" variant="outline" className="h-8 gap-1.5 text-xs" disabled={uploading > 0} onClick={() => fileRef.current?.click()}>
              <Upload className="h-3.5 w-3.5" aria-hidden />{uploading > 0 ? `Uploading ${uploading}…` : "Upload"}
            </Button>
            <Button size="sm" variant={recording ? "destructive" : "outline"} className="h-8 gap-1.5 text-xs" onClick={recording ? stopRecording : startRecording}
              aria-pressed={recording}>
              {recording ? <Square className="h-3.5 w-3.5" aria-hidden /> : <Mic className="h-3.5 w-3.5" aria-hidden />}
              {recording ? <span className="tabular-nums">Stop · {clock(recordSecs)}</span> : "Voice note"}
            </Button>
          </div>
          <p className="text-[11px] text-muted-foreground">Up to 10 MB a file. Everyone who can see this lead can open them.</p>
        </div>
      )}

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
    </Panel>
  );
}
