"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { format, formatDistanceToNowStrict, isPast } from "date-fns";
import {
  CheckCircle2,
  Clock,
  Edit3,
  ExternalLink,
  ListChecks,
  MapPin,
  MessageSquare,
  PhoneCall,
  Plus,
  Repeat,
  Send,
  Trash2,
  UserCheck,
  XCircle,
  AlertTriangle,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Textarea } from "@/components/ui/textarea";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { followupsApi } from "@/lib/api/followups";
import { encodeLeadId } from "@/lib/lead-id-codec";
import {
  PRIORITY_META,
  TYPE_META,
  extractApiError,
} from "./followup-constants";
import { SnoozeMenu } from "./snooze-menu";

export function FollowupDetailDrawer({
  followupId,
  open,
  onOpenChange,
  assignableUsers = [],
  onEdit,
  onChanged,
  onLogCall,
  onSelectFollowup,
}) {
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(false);
  const [newTaskLabel, setNewTaskLabel] = useState("");
  const [addingTask, setAddingTask] = useState(false);
  const [commentBody, setCommentBody] = useState("");
  const [postingComment, setPostingComment] = useState(false);
  const [completionNotes, setCompletionNotes] = useState("");
  const [completing, setCompleting] = useState(false);
  const [forceConfirmOpen, setForceConfirmOpen] = useState(false);
  const [cancelConfirmOpen, setCancelConfirmOpen] = useState(false);
  const [nextOccurrence, setNextOccurrence] = useState(null);

  const loadDetail = useCallback(async () => {
    if (!followupId || !open) return;
    setLoading(true);
    try {
      const data = await followupsApi.get(followupId);
      setDetail(data);
    } catch (err) {
      toast.error(extractApiError(err, "Failed to load follow-up details"));
    } finally {
      setLoading(false);
    }
  }, [followupId, open]);

  useEffect(() => {
    if (open && followupId) {
      loadDetail();
      setForceConfirmOpen(false);
      setCompletionNotes("");
      setNextOccurrence(null);
    }
  }, [open, followupId, loadDetail]);

  const isClosed =
    detail?.status === "COMPLETED" || detail?.status === "CANCELLED";
  const checklist = detail?.checklist || [];
  const comments = detail?.comments || [];
  const openChecklistCount = checklist.filter((i) => !i.completed).length;
  const checklistPct =
    checklist.length > 0
      ? Math.round(((checklist.length - openChecklistCount) / checklist.length) * 100)
      : 0;

  const handleAddChecklist = async (e) => {
    e.preventDefault();
    const label = newTaskLabel.trim();
    if (!label || !detail?.id) return;
    setAddingTask(true);
    try {
      await followupsApi.addChecklistItem(detail.id, label);
      setNewTaskLabel("");
      await loadDetail();
      onChanged?.();
    } catch (err) {
      toast.error(extractApiError(err, "Could not add checklist item"));
    } finally {
      setAddingTask(false);
    }
  };

  const handleToggleChecklist = async (itemId) => {
    if (!detail?.id) return;
    try {
      await followupsApi.toggleChecklistItem(detail.id, itemId);
      await loadDetail();
      onChanged?.();
    } catch (err) {
      toast.error(extractApiError(err, "Could not update checklist item"));
    }
  };

  const handleDeleteChecklist = async (itemId) => {
    if (!detail?.id) return;
    try {
      await followupsApi.removeChecklistItem(detail.id, itemId);
      await loadDetail();
      onChanged?.();
    } catch (err) {
      toast.error(extractApiError(err, "Could not delete checklist item"));
    }
  };

  const handleAddComment = async (e) => {
    e.preventDefault();
    const body = commentBody.trim();
    if (!body || !detail?.id) return;
    setPostingComment(true);
    try {
      await followupsApi.addComment(detail.id, body);
      setCommentBody("");
      await loadDetail();
      onChanged?.();
    } catch (err) {
      toast.error(extractApiError(err, "Could not post comment"));
    } finally {
      setPostingComment(false);
    }
  };

  const handleSnooze = async (payload) => {
    if (!detail?.id) return false;
    try {
      await followupsApi.snooze(detail.id, payload);
      toast.success("Follow-up snoozed");
      await loadDetail();
      onChanged?.();
      return true;
    } catch (err) {
      toast.error(extractApiError(err, "Snooze failed"));
      return false;
    }
  };

  const handleReassign = async (userId) => {
    if (!detail?.id || !userId || userId === detail.userId) return;
    try {
      await followupsApi.reassign(detail.id, { assignedUserId: userId });
      toast.success("Follow-up reassigned");
      await loadDetail();
      onChanged?.();
    } catch (err) {
      toast.error(extractApiError(err, "Reassign failed"));
    }
  };

  const handleComplete = async (force = false) => {
    if (!detail?.id) return;
    if (openChecklistCount > 0 && !force) {
      setForceConfirmOpen(true);
      return;
    }
    setCompleting(true);
    try {
      const res = await followupsApi.complete(detail.id, {
        notes: completionNotes.trim() || undefined,
        force,
      });
      setForceConfirmOpen(false);
      setCompletionNotes("");
      if (res?.nextOccurrenceId && res?.nextOccurrenceDueAt) {
        setNextOccurrence({ id: res.nextOccurrenceId, dueAt: res.nextOccurrenceDueAt });
        toast.success(
          `Completed! Next recurring follow-up scheduled for ${format(
            new Date(res.nextOccurrenceDueAt),
            "dd MMM, hh:mm a"
          )}`
        );
      } else {
        setNextOccurrence(null);
        toast.success("Follow-up marked complete");
      }
      await loadDetail();
      onChanged?.();
    } catch (err) {
      toast.error(extractApiError(err, "Could not complete follow-up"));
    } finally {
      setCompleting(false);
    }
  };

  const handleCancel = async () => {
    if (!detail?.id) return;
    try {
      await followupsApi.cancel(detail.id);
      setCancelConfirmOpen(false);
      toast.success("Follow-up cancelled");
      await loadDetail();
      onChanged?.();
    } catch (err) {
      toast.error(extractApiError(err, "Cancel failed"));
    }
  };

  const typeMeta = TYPE_META[detail?.type] || TYPE_META.FOLLOW_UP;
  const TypeIcon = typeMeta.icon;
  const priorityMeta = PRIORITY_META[detail?.priority] || PRIORITY_META.NORMAL;
  const dueDate = detail?.dueAt ? new Date(detail.dueAt) : null;
  const overdue = Boolean(dueDate && !isClosed && isPast(dueDate));

  return (
    <>
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent
          side="right"
          className="w-full sm:max-w-lg overflow-y-auto p-0 flex flex-col"
        >
          <SheetHeader className="border-b border-border px-5 py-4">
            <div className="flex flex-wrap items-center gap-1.5 pr-6">
              <Badge variant="outline" className={`text-[10px] gap-1 ${typeMeta.badgeClass}`}>
                <TypeIcon className="h-3 w-3" />
                {typeMeta.label}
              </Badge>
              <Badge variant="outline" className={`text-[10px] ${priorityMeta.badgeClass}`}>
                {priorityMeta.label}
              </Badge>
              {detail?.status && (
                <Badge
                  variant={overdue ? "destructive" : "secondary"}
                  className="text-[10px]"
                >
                  {overdue ? "Overdue" : detail.status}
                </Badge>
              )}
              {detail?.repeatType && detail.repeatType !== "NONE" && (
                <Badge variant="outline" className="text-[10px] gap-1">
                  <Repeat className="h-2.5 w-2.5" />
                  {detail.repeatType} #{detail.repeatOccurrence || 1}
                </Badge>
              )}
            </div>
            <SheetTitle className="text-base leading-snug pt-1">
              {loading && !detail ? "Loading follow-up..." : detail?.title || "Follow-up Details"}
            </SheetTitle>
            {dueDate && (
              <SheetDescription className="text-xs flex flex-wrap items-center gap-2">
                <span className={overdue ? "font-semibold text-destructive" : "text-muted-foreground"}>
                  <Clock className="inline h-3.5 w-3.5 mr-1 -mt-0.5" />
                  {format(dueDate, "EEE, dd MMM yyyy · hh:mm a")} (
                  {formatDistanceToNowStrict(dueDate, { addSuffix: true })})
                </span>
              </SheetDescription>
            )}
          </SheetHeader>

          {loading && !detail ? (
            <div className="p-6 text-xs text-muted-foreground">Loading full details...</div>
          ) : !detail ? (
            <div className="p-6 text-xs text-muted-foreground">Select a follow-up to inspect.</div>
          ) : (
            <div className="flex-1 space-y-5 p-5">
              {/* Lead Card */}
              {detail.customerId && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-muted/30 p-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <Link
                        href={`/leads/active/${encodeLeadId(detail.customerId)}`}
                        className="text-sm font-semibold text-primary hover:underline inline-flex items-center gap-1"
                      >
                        <span>{detail.customerName || "Lead"}</span>
                        <ExternalLink className="h-3 w-3" />
                      </Link>
                      {detail.customerStage && (
                        <Badge variant="secondary" className="text-[10px]">
                          {detail.customerStage}
                        </Badge>
                      )}
                    </div>
                    <p className="text-[11px] text-muted-foreground mt-0.5">
                      {detail.customerPhone || "No phone"}
                      {detail.customerCompany ? ` · ${detail.customerCompany}` : ""}
                      {detail.customerCity ? ` · ${detail.customerCity}` : ""}
                    </p>
                  </div>
                  {detail.customerPhone && onLogCall && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="h-7 px-2.5 text-xs gap-1"
                      onClick={() => onLogCall(detail)}
                    >
                      <PhoneCall className="h-3 w-3" />
                      Log Call
                    </Button>
                  )}
                </div>
              )}

              {/* Quick Management Actions */}
              {!isClosed && (
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => onEdit?.(detail)}
                    className="h-8 px-2.5 text-xs gap-1.5"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    Edit
                  </Button>
                  <SnoozeMenu onSnooze={handleSnooze} align="start" />
                  {assignableUsers.length > 0 && (
                    <Select value={detail.userId || ""} onValueChange={handleReassign}>
                      <SelectTrigger className="h-8 w-44 text-xs">
                        <UserCheck className="h-3.5 w-3.5 mr-1 text-muted-foreground shrink-0" />
                        <SelectValue placeholder="Reassign" />
                      </SelectTrigger>
                      <SelectContent>
                        {detail.userId && !assignableUsers.some((u) => u.id === detail.userId) && (
                          <SelectItem value={detail.userId} className="text-xs">
                            {detail.userName || "Current owner"}
                          </SelectItem>
                        )}
                        {assignableUsers.map((u) => (
                          <SelectItem key={u.id} value={u.id} className="text-xs">
                            {u.fullName || u.email}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => setCancelConfirmOpen(true)}
                    className="h-8 px-2.5 text-xs text-destructive hover:text-destructive hover:bg-destructive/10 gap-1"
                  >
                    <XCircle className="h-3.5 w-3.5" />
                    Cancel
                  </Button>
                </div>
              )}

              {/* Context, Location & Notes */}
              {(detail.location || detail.description || detail.notes) && (
                <div className="space-y-2 rounded-lg border border-border p-3 text-xs">
                  {detail.location && (
                    <div className="flex items-start gap-2 text-muted-foreground">
                      <MapPin className="h-3.5 w-3.5 mt-0.5 shrink-0 text-primary" />
                      <span className="text-foreground">{detail.location}</span>
                    </div>
                  )}
                  {detail.description && (
                    <div>
                      <span className="font-semibold text-foreground block mb-0.5">Agenda</span>
                      <p className="text-muted-foreground whitespace-pre-wrap">{detail.description}</p>
                    </div>
                  )}
                  {detail.notes && (
                    <div>
                      <span className="font-semibold text-foreground block mb-0.5">Notes</span>
                      <p className="text-muted-foreground whitespace-pre-wrap">{detail.notes}</p>
                    </div>
                  )}
                </div>
              )}

              {/* Subtasks Checklist */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-foreground inline-flex items-center gap-1.5">
                    <ListChecks className="h-3.5 w-3.5 text-primary" />
                    Subtasks Checklist ({checklist.length - openChecklistCount}/{checklist.length})
                  </span>
                  {checklist.length > 0 && (
                    <span className="text-[11px] font-medium text-muted-foreground">{checklistPct}%</span>
                  )}
                </div>

                {checklist.length > 0 && <Progress value={checklistPct} className="h-1.5" />}

                <div className="space-y-1.5">
                  {checklist.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-2 rounded-md border border-border/70 px-2.5 py-1.5 text-xs"
                    >
                      <label className="flex items-center gap-2 min-w-0 flex-1 cursor-pointer">
                        <Checkbox
                          checked={item.completed}
                          disabled={isClosed}
                          onCheckedChange={() => handleToggleChecklist(item.id)}
                        />
                        <span
                          className={
                            item.completed
                              ? "line-through text-muted-foreground truncate"
                              : "text-foreground truncate"
                          }
                        >
                          {item.label}
                        </span>
                      </label>
                      {!isClosed && (
                        <button
                          type="button"
                          onClick={() => handleDeleteChecklist(item.id)}
                          className="text-muted-foreground hover:text-destructive p-1"
                          aria-label="Remove checklist item"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>

                {!isClosed && (
                  <form onSubmit={handleAddChecklist} className="flex gap-1.5">
                    <Input
                      value={newTaskLabel}
                      onChange={(e) => setNewTaskLabel(e.target.value)}
                      placeholder="Add subtask..."
                      className="h-8 text-xs"
                    />
                    <Button type="submit" size="sm" variant="outline" disabled={addingTask} className="h-8 px-2.5 text-xs">
                      <Plus className="h-3.5 w-3.5" />
                    </Button>
                  </form>
                )}
              </div>

              {/* Complete Section */}
              {nextOccurrence?.id && onSelectFollowup && (
                <div className="flex items-center justify-between gap-2 rounded-lg border border-primary/30 bg-primary/5 p-3 text-xs">
                  <div className="min-w-0">
                    <p className="font-semibold text-foreground">Next recurring occurrence scheduled</p>
                    <p className="text-[11px] text-muted-foreground">
                      {format(new Date(nextOccurrence.dueAt), "EEE, dd MMM yyyy · hh:mm a")}
                    </p>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => onSelectFollowup(nextOccurrence.id)}
                    className="h-7 px-2.5 text-xs shrink-0"
                  >
                    Open Next
                  </Button>
                </div>
              )}

              {!isClosed && (
                <div className="space-y-2 rounded-lg border border-emerald-500/30 bg-emerald-500/[0.04] p-3">
                  <span className="text-xs font-semibold text-foreground block">
                    Complete Follow-up
                  </span>
                  <Textarea
                    rows={2}
                    value={completionNotes}
                    onChange={(e) => setCompletionNotes(e.target.value)}
                    placeholder="Optional outcome summary or next step note..."
                    className="text-xs bg-background"
                  />
                  {forceConfirmOpen && (
                    <div className="flex items-start justify-between gap-2 rounded-md border border-amber-500/40 bg-amber-500/10 p-2 text-[11px] text-amber-800 dark:text-amber-300">
                      <div className="flex items-start gap-1.5">
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                        <span>
                          {openChecklistCount} checklist item{openChecklistCount === 1 ? " is" : "s are"} still open. Complete anyway?
                        </span>
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        disabled={completing}
                        onClick={() => handleComplete(true)}
                        className="h-6 px-2 text-[11px] shrink-0"
                      >
                        Force Complete
                      </Button>
                    </div>
                  )}
                  <Button
                    type="button"
                    size="sm"
                    disabled={completing}
                    onClick={() => handleComplete(false)}
                    className="w-full h-8 text-xs gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {completing ? "Completing..." : "Mark Follow-up Complete"}
                  </Button>
                </div>
              )}

              {/* Comments Feed */}
              <div className="space-y-2.5 border-t border-border pt-4">
                <span className="text-xs font-semibold text-foreground inline-flex items-center gap-1.5">
                  <MessageSquare className="h-3.5 w-3.5 text-primary" />
                  Comments ({comments.length})
                </span>
                <div className="space-y-2 max-h-48 overflow-y-auto">
                  {comments.length === 0 ? (
                    <p className="text-[11px] text-muted-foreground">No comments added yet.</p>
                  ) : (
                    comments.map((c) => (
                      <div key={c.id} className="rounded-md bg-muted/40 px-3 py-2 text-xs">
                        <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                          <span className="font-semibold text-foreground">{c.authorName || "Team Member"}</span>
                          <span>
                            {c.createdAt ? format(new Date(c.createdAt), "dd MMM, hh:mm a") : ""}
                          </span>
                        </div>
                        <p className="mt-1 text-foreground whitespace-pre-wrap">{c.body}</p>
                      </div>
                    ))
                  )}
                </div>

                <form onSubmit={handleAddComment} className="flex gap-1.5">
                  <Input
                    value={commentBody}
                    onChange={(e) => setCommentBody(e.target.value)}
                    placeholder="Add a comment or update..."
                    className="h-8 text-xs"
                  />
                  <Button type="submit" size="sm" disabled={postingComment} className="h-8 px-3 text-xs gap-1">
                    <Send className="h-3 w-3" />
                    Post
                  </Button>
                </form>
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>

      <AlertDialog open={cancelConfirmOpen} onOpenChange={setCancelConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Cancel this follow-up?</AlertDialogTitle>
            <AlertDialogDescription>
              The follow-up will be marked as cancelled and removed from your active queue.
              Your lead&apos;s next follow-up date will automatically recalculate.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={handleCancel}
            >
              Cancel Follow-up
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
