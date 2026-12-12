"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Calendar, Check, Copy, ExternalLink, Loader2, MessageCircle, Video } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { googleMeetApi } from "@/lib/api/integrations";

function defaultDateTimeLocal() {
  const d = new Date(Date.now() + 15 * 60000);
  d.setMinutes(Math.ceil(d.getMinutes() / 15) * 15, 0, 0);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function GoogleMeetDialog({ open, onOpenChange, customer, onCreated }) {
  const [caps, setCaps] = useState(null);
  const [loadingCaps, setLoadingCaps] = useState(false);
  const [summary, setSummary] = useState("");
  const [startTime, setStartTime] = useState("");
  const [duration, setDuration] = useState("30");
  const [createReminder, setCreateReminder] = useState(true);
  const [creating, setCreating] = useState(false);
  const [created, setCreated] = useState(null);
  const [copied, setCopied] = useState(false);

  const leadName = customer?.fullName || [customer?.firstName, customer?.lastName].filter(Boolean).join(" ") || "Lead";
  const leadPhone = String(customer?.phone || "").replace(/[^\d]/g, "");

  useEffect(() => {
    if (!open) return;
    setCreated(null);
    setSummary(`Discovery Call — ${leadName}`);
    setStartTime(defaultDateTimeLocal());
    setLoadingCaps(true);
    googleMeetApi.capabilities()
      .then((c) => setCaps(c))
      .catch(() => setCaps(null))
      .finally(() => setLoadingCaps(false));
  }, [open, leadName]);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!startTime) return toast.error("Pick meeting date and time");
    const isoStart = new Date(startTime).toISOString();
    setCreating(true);
    try {
      const res = await googleMeetApi.createMeeting({
        customerId: customer?.id || null,
        summary: summary.trim() || `Discovery Call — ${leadName}`,
        startTime: isoStart,
        durationMinutes: Number(duration) || 30,
        calendarId: caps?.defaultCalendarId || undefined,
        createReminder,
      });
      setCreated(res);
      toast.success("Google Meet link created");
      onCreated?.(res);
    } catch (err) {
      toast.error(err?.message || "Could not create Google Meet link");
    } finally {
      setCreating(false);
    }
  };

  const copyMeet = async () => {
    if (!created?.meetLink) return;
    try {
      await navigator.clipboard.writeText(created.meetLink);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
      toast.success("Meet link copied");
    } catch {
      toast.error("Copy blocked by browser");
    }
  };

  const waShareHref = created?.meetLink && leadPhone
    ? `https://wa.me/${leadPhone.length === 10 ? "91" + leadPhone : leadPhone}?text=${encodeURIComponent(
        `Hi ${leadName}, here is our Google Meet link for ${created.summary}: ${created.meetLink}`
      )}`
    : null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <Video className="h-4 w-4 text-primary" aria-hidden />
            Schedule Google Meet
          </DialogTitle>
          <DialogDescription className="text-xs">
            Generates a real Google Meet video link on your connected Google Calendar and logs it against {leadName}.
          </DialogDescription>
        </DialogHeader>

        {loadingCaps ? (
          <div className="flex items-center gap-2 py-6 text-xs text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" /> Checking Google Meet status…
          </div>
        ) : !caps?.ready ? (
          <div className="space-y-3 rounded-md border border-border bg-muted/30 p-4">
            <p className="text-sm font-medium text-foreground">Google Meet is not authorized yet</p>
            <p className="text-xs text-muted-foreground">
              {caps?.oauthConnected
                ? "Google Meet is paused in Integration Settings. Switch it on to generate meeting links."
                : "Connect a Google Workspace account under Integrations → Google Meet to generate 1-click links."}
            </p>
            <Button asChild size="sm">
              <Link href="/integrations/google_meet">Open Google Meet settings</Link>
            </Button>
          </div>
        ) : created ? (
          <div className="space-y-4">
            <div className="rounded-md border border-success/40 bg-success/5 p-3 space-y-2">
              <p className="text-xs font-medium text-foreground">{created.summary}</p>
              <div className="flex items-center gap-2 rounded border border-border bg-card px-2.5 py-1.5">
                <code className="flex-1 truncate font-mono text-xs text-foreground">{created.meetLink}</code>
                <Button type="button" size="sm" variant="ghost" className="h-7 px-2 text-xs" onClick={copyMeet}>
                  {copied ? <Check className="h-3.5 w-3.5 text-success" /> : <Copy className="h-3.5 w-3.5" />}
                </Button>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button asChild size="sm">
                <a href={created.meetLink} target="_blank" rel="noreferrer">
                  <Video className="h-3.5 w-3.5" /> Join Meet <ExternalLink className="h-3 w-3" />
                </a>
              </Button>
              {waShareHref && (
                <Button asChild size="sm" variant="outline">
                  <a href={waShareHref} target="_blank" rel="noreferrer">
                    <MessageCircle className="h-3.5 w-3.5" /> Share on WhatsApp
                  </a>
                </Button>
              )}
              {created.htmlLink && (
                <Button asChild size="sm" variant="ghost">
                  <a href={created.htmlLink} target="_blank" rel="noreferrer">
                    <Calendar className="h-3.5 w-3.5" /> Open Calendar
                  </a>
                </Button>
              )}
            </div>
          </div>
        ) : (
          <form onSubmit={handleCreate} className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="gm-title" className="text-xs">Meeting title</Label>
              <Input id="gm-title" value={summary} onChange={(e) => setSummary(e.target.value)} className="h-9 text-xs" required />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="gm-start" className="text-xs">Start date &amp; time</Label>
                <Input id="gm-start" type="datetime-local" value={startTime} onChange={(e) => setStartTime(e.target.value)} className="h-9 text-xs" required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="gm-dur" className="text-xs">Duration</Label>
                <Select value={duration} onValueChange={setDuration}>
                  <SelectTrigger id="gm-dur" className="h-9 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="15">15 minutes</SelectItem>
                    <SelectItem value="30">30 minutes</SelectItem>
                    <SelectItem value="45">45 minutes</SelectItem>
                    <SelectItem value="60">60 minutes</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <label className="flex items-center gap-2 text-xs text-muted-foreground pt-1">
              <Checkbox checked={createReminder} onCheckedChange={(v) => setCreateReminder(!!v)} />
              Save as CRM follow-up task {customer?.email ? `& send invite to ${customer.email}` : ""}
            </label>
            <div className="flex items-center justify-between pt-2">
              <span className="text-2xs text-muted-foreground truncate max-w-[200px]">
                Calendar: {caps.connectedEmail || caps.defaultCalendarId || "primary"}
              </span>
              <Button type="submit" size="sm" disabled={creating}>
                {creating && <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" />}
                Create Meet link
              </Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
