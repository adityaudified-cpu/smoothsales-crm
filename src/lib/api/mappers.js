// Translates between the frontend lead shape and the backend Customer DTOs
// (CustomerResponse / CustomerRequest / CustomerPatchRequest in Smoothsales-crm-backend).

// Frontend stage name ↔ Customer.LeadStage
export const STAGE_TO_API = {
  "New Lead": "NEW",
  New: "NEW",
  Contacted: "CONTACTED",
  Qualified: "QUALIFIED",
  "Meeting Scheduled": "SITE_VISIT_SCHEDULED",
  "Site Visit Done": "SITE_VISIT_DONE",
  "Proposal Sent": "NEGOTIATION",
  Negotiation: "NEGOTIATION",
  "Deal Won": "BOOKED",
  Lost: "LOST",
  "Not Interested": "LOST",
  Disqualified: "JUNK",
};
export const STAGE_FROM_API = {
  NEW: "New Lead",
  CONTACTED: "Contacted",
  QUALIFIED: "Qualified",
  SITE_VISIT_SCHEDULED: "Meeting Scheduled",
  SITE_VISIT_DONE: "Site Visit Done",
  NEGOTIATION: "Proposal Sent",
  BOOKED: "Deal Won",
  LOST: "Lost",
  JUNK: "Disqualified",
};

// Frontend source label ↔ Customer.LeadSource; labels with no enum go to OTHER + sourceDetail.
export const SOURCE_TO_API = {
  Manual: "MANUAL",
  "CSV Upload": "MANUAL",
  "Meta Ads": "META_LEAD_AD",
  Facebook: "FACEBOOK_AD",
  "Facebook Ads": "FACEBOOK_AD",
  Google: "GOOGLE",
  "Google Ads": "GOOGLE_AD",
  Website: "WEBSITE",
  LinkedIn: "LINKEDIN",
  WhatsApp: "WHATSAPP_CTWA",
  "WhatsApp Campaign": "WHATSAPP_CAMPAIGN",
  "Call Campaign": "CALL_CAMPAIGN",
  "99acres": "PORTAL_99ACRES",
  MagicBricks: "PORTAL_MAGICBRICKS",
  "Housing.com": "PORTAL_HOUSING",
  Referral: "REFERRAL",
  "Walk-in": "WALK_IN",
};
export const SOURCE_FROM_API = Object.fromEntries(Object.entries(SOURCE_TO_API).reverse().map(([label, value]) => [value, label]));
SOURCE_FROM_API.MANUAL = "Manual";
SOURCE_FROM_API.OTHER = "Other";

export const LEAD_SOURCE_OPTIONS = ["Manual", "Meta Ads", "Google Ads", "Website", "IndiaMART", "JustDial", "WhatsApp", "Referral", "Walk-in", "99acres", "MagicBricks", "Housing.com", "LinkedIn", "Other"];

// Priority: 1–5 stars ↔ HIGH | MEDIUM | LOW
export const priorityToApi = (stars) => (Number(stars) >= 4 ? "HIGH" : Number(stars) === 3 ? "MEDIUM" : Number(stars) > 0 ? "LOW" : null);
export const priorityFromApi = (value) => ({ HIGH: 5, MEDIUM: 3, LOW: 2 })[String(value || "").toUpperCase()] || 3;

export function splitName(fullName = "") {
  const parts = String(fullName).trim().split(/\s+/);
  return { firstName: parts[0] || "", lastName: parts.slice(1).join(" ") || null };
}

const toDateOnly = (value) => {
  if (!value) return null;
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value.trim())) {
    return value.trim();
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const initialsOf = (name = "") => name.split(/\s+/).map((part) => part[0]).join("").slice(0, 2).toUpperCase();

// CustomerResponse → lead used across the Leads pages
export function customerToLead(customer) {
  const name = customer.fullName || [customer.firstName, customer.lastName].filter(Boolean).join(" ");
  const source = customer.source === "OTHER" && customer.sourceDetail ? customer.sourceDetail : SOURCE_FROM_API[customer.source] || customer.source || "Manual";
  return {
    id: customer.id,
    lead_name: name,
    name,
    first_name: customer.firstName,
    last_name: customer.lastName,
    mobile_number: customer.phone || "",
    phone: customer.phone || "",
    alternate_phone: customer.alternatePhone || "",
    email: customer.email || "",
    business: customer.company || "",
    city: customer.preferredLocation || "",
    lead_stage: STAGE_FROM_API[customer.stage] || customer.stage || "New Lead",
    lead_status: customer.status,
    lead_source: source,
    source_detail: customer.sourceDetail || "",
    source_platform: customer.sourcePlatform || "",
    source_campaign_id: customer.sourceCampaignId || "",
    source_form_id: customer.sourceFormId || "",
    source_level_2: customer.campaignName || customer.utmCampaign || "",
    source_level_3: customer.utmSource && customer.utmMedium ? `${customer.utmSource} / ${customer.utmMedium}` : customer.utmSource || "",
    utm_source: customer.utmSource || "",
    utm_medium: customer.utmMedium || "",
    utm_campaign: customer.utmCampaign || "",
    utm_term: customer.utmTerm || "",
    utm_content: customer.utmContent || "",
    gclid: customer.gclid || "",
    gbraid: customer.gbraid || "",
    wbraid: customer.wbraid || "",
    fbc: customer.fbc || "",
    fbp: customer.fbp || "",
    landing_page: customer.landingPage || "",
    submitted_url: customer.landingPage || "",
    website_domain: (() => {
      if (!customer.landingPage) return "";
      try { return new URL(customer.landingPage).hostname; } catch { return ""; }
    })(),
    referrer: customer.referrer || "",
    campaignName: customer.campaignName || "",
    formName: customer.formName || "",
    pageName: customer.pageName || "",
    lead_owner: customer.assignedStaffId ? { id: customer.assignedStaffId, name: customer.assignedStaffName || "Assigned", initials: initialsOf(customer.assignedStaffName || "") } : null,
    lead_priority: priorityFromApi(customer.priority),
    budget_range: customer.budget || "",
    budget_min: customer.budgetMin,
    budget_max: customer.budgetMax,
    preferred_service: customer.propertyInterest || "",
    next_followup: customer.followUpAt || customer.nextEligibleCallAt || (customer.followUpDate ? `${customer.followUpDate}T10:00:00` : null),
    lead_disposition: customer.lastCallOutcome || "",
    last_call_outcome: customer.lastCallOutcome || "",
    last_call_outcome_code: customer.lastCallOutcomeCode || "",
    last_call_connected: customer.lastCallConnected,
    closed_reason: customer.closedReason || "",
    custom_fields: (() => {
      if (!customer.customFieldsJson) return {};
      try { return JSON.parse(customer.customFieldsJson); } catch { return {}; }
    })(),
    last_user_remark: customer.notes || "",
    attempts: customer.totalCalls || 0,
    awaiting_first_touch: customer.totalCalls ? "NO" : "YES",
    dealValueINR: customer.totalValue || 0,
    last_worked: customer.lastWorkedAt || customer.lastInteraction || null,
    created_at: customer.createdAt,
    started_work_on: customer.createdAt,
    last_updated: customer.updatedAt,
    dnd_registered: Boolean(customer.dndRegistered),
    whatsapp_consent: customer.whatsappConsent !== false,
    call_consent: customer.callConsent !== false,
    email_consent: Boolean(customer.emailConsent),
    occurrence_count: customer.occurrenceCount,
    tags: [],
  };
}

// Lead (create form or import row) → CustomerRequest
export function leadToCustomerRequest(lead) {
  const { firstName, lastName } = splitName(lead.lead_name || lead.name);
  const sourceEnum = SOURCE_TO_API[lead.lead_source];
  return {
    firstName,
    lastName,
    phone: lead.mobile_number || lead.phone || null,
    alternatePhone: lead.alternate_phone || null,
    email: lead.email || null,
    company: lead.business || null,
    stage: STAGE_TO_API[lead.lead_stage] || "NEW",
    source: sourceEnum || (lead.lead_source ? "OTHER" : "MANUAL"),
    sourceDetail: sourceEnum ? lead.source_level_2 || null : lead.lead_source || null,
    assignedStaffId: lead.lead_owner?.id || null,
    whatsappConsent: lead.whatsapp_consent !== false,
    callConsent: lead.call_consent !== false,
    propertyInterest: lead.preferred_service || null,
    budgetMin: lead.budget_min ?? null,
    budgetMax: lead.budget_max ?? null,
    preferredLocation: lead.city || null,
    followUpDate: toDateOnly(lead.next_followup),
    notes: lead.last_user_remark || lead.notes || null,
    priority: priorityToApi(lead.lead_priority),
    totalValue: lead.dealValueINR || null,
  };
}

// Partial lead updates → CustomerPatchRequest. Returns null when nothing maps to the backend.
export function updatesToCustomerPatch(updates) {
  const patch = {};
  if ("lead_name" in updates) Object.assign(patch, splitName(updates.lead_name));
  if ("mobile_number" in updates) patch.phone = updates.mobile_number || null;
  if ("alternate_phone" in updates) patch.alternatePhone = updates.alternate_phone || null;
  if ("email" in updates) patch.email = updates.email || null;
  if ("business" in updates) patch.company = updates.business || null;
  if ("lead_stage" in updates) patch.stage = STAGE_TO_API[updates.lead_stage] || null;
  if ("lead_status" in updates) patch.status = updates.lead_status;
  if ("lead_owner" in updates && updates.lead_owner?.id) patch.assignedStaffId = updates.lead_owner.id;
  if ("dealValueINR" in updates) patch.totalValue = updates.dealValueINR;
  if ("preferred_service" in updates) patch.propertyInterest = updates.preferred_service || null;
  if ("lead_priority" in updates) patch.priority = priorityToApi(updates.lead_priority);
  if ("last_user_remark" in updates) patch.notes = updates.last_user_remark || null;
  // Blank clears the city on the backend (null would mean "leave it").
  if ("city" in updates) patch.preferredLocation = updates.city || "";
  // A negative budget clears it on the backend.
  if ("budget_min" in updates) patch.budgetMin = updates.budget_min == null || updates.budget_min === "" ? -1 : Number(updates.budget_min);
  if ("budget_max" in updates) patch.budgetMax = updates.budget_max == null || updates.budget_max === "" ? -1 : Number(updates.budget_max);
  if ("next_followup" in updates) {
    const when = updates.next_followup ? new Date(updates.next_followup) : null;
    if (when && !Number.isNaN(when.getTime())) patch.followUpAt = when.toISOString();
    else patch.clearFollowUp = true;
  }
  // Only the keys given change; a blank value removes that field.
  if ("custom_fields" in updates && updates.custom_fields && typeof updates.custom_fields === "object") {
    patch.customFields = Object.fromEntries(Object.entries(updates.custom_fields).map(([k, v]) => [k, v == null ? "" : String(v)]));
  }
  return Object.keys(patch).length ? patch : null;
}

// Frontend disposition id → CallDisposition.DispositionOutcome
export const DISPOSITION_TO_API = {
  interested: "INTERESTED",
  meeting_agreed: "MEETING_AGREED",
  send_more_info: "SEND_MORE_INFO",
  call_back_later: "CALL_BACK_LATER",
  callback: "CALL_BACK_LATER",
  not_interested: "NOT_INTERESTED",
  budget_mismatch: "BUDGET_MISMATCH",
  rnr: "RNR",
  no_answer: "RNR",
  busy: "BUSY",
  cut_the_call: "CUT_THE_CALL",
  not_reachable: "NOT_REACHABLE",
  switched_off: "SWITCHED_OFF",
  invalid: "INVALID",
  multiple_rnr: "MULTIPLE_RNR",
};
