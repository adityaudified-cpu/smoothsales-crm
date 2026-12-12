"use client";

import { useParams } from "next/navigation";
import { CalendlyDetail } from "@/components/integrations/calendly-detail";
import { ExotelDetail } from "@/components/integrations/exotel-detail";
import { GenericIntegrationDetail } from "@/components/integrations/generic-integration-detail";
import { GoogleConversionsDetail } from "@/components/integrations/google-conversions-detail";
import { GoogleFormsDetail } from "@/components/integrations/google-forms-detail";
import { GoogleMeetDetail } from "@/components/integrations/google-meet-detail";
import { GoogleSheetsDetail } from "@/components/integrations/google-sheets-detail";
import { MetaAdsDetail } from "@/components/integrations/meta-ads-detail";
import { MetaCapiDetail } from "@/components/integrations/meta-capi-detail";
import { WebsiteDetail } from "@/components/integrations/website-detail";
import { WebsiteChatDetail } from "@/components/integrations/website-chat-detail";

const DETAILS = {
  website_chat: WebsiteChatDetail,
  meta_ads: MetaAdsDetail,
  meta_capi: MetaCapiDetail,
  website: WebsiteDetail,
  wordpress: WebsiteDetail,
  wix: WebsiteDetail,
  shopify: WebsiteDetail,
  google_ads: GoogleFormsDetail,
  google_oci: GoogleConversionsDetail,
  calendly: CalendlyDetail,
  google_meet: GoogleMeetDetail,
  google_sheets: GoogleSheetsDetail,
  exotel: ExotelDetail,
};

export default function IntegrationDetailPage() {
  const { key } = useParams();
  const k = String(key).toLowerCase();
  const Detail = DETAILS[k] || GenericIntegrationDetail;
  return <Detail integrationKey={k} />;
}