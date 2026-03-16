/**
 * Superbill PDF Renderer
 *
 * Generates a clean superbill PDF from scratch using pdf-lib.
 * Consumes the same CMS1500Input shape for consistency.
 */

import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import type { CMS1500Input } from "./cms1500-mapper";

const BLACK = rgb(0, 0, 0);
const GRAY = rgb(0.4, 0.4, 0.4);
const LIGHT_GRAY = rgb(0.92, 0.92, 0.92);
const BORDER = rgb(0.75, 0.75, 0.75);

const PAGE_W = 612;
const PAGE_H = 792;
const MARGIN = 48;
const CONTENT_W = PAGE_W - MARGIN * 2;

function formatDate(dateStr: string | null): string {
  if (!dateStr) return "—";
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

export async function renderSuperbill(
  input: CMS1500Input
): Promise<Uint8Array> {
  const { claim, patient, clinic } = input;
  const doc = await PDFDocument.create();
  const page = doc.addPage([PAGE_W, PAGE_H]);

  const regular = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const mono = await doc.embedFont(StandardFonts.Courier);

  let y = PAGE_H - MARGIN;

  // Helper: draw text
  function text(
    x: number,
    yPos: number,
    str: string,
    opts: {
      font?: typeof regular;
      size?: number;
      color?: typeof BLACK;
    } = {}
  ) {
    const { font: f = regular, size = 9, color = BLACK } = opts;
    page.drawText(str || "", { x, y: yPos, size, font: f, color });
  }

  // Helper: draw horizontal line
  function hLine(yPos: number) {
    page.drawLine({
      start: { x: MARGIN, y: yPos },
      end: { x: PAGE_W - MARGIN, y: yPos },
      thickness: 0.5,
      color: BORDER,
    });
  }

  // Helper: draw filled rect
  function rect(
    x: number,
    yPos: number,
    w: number,
    h: number,
    color = LIGHT_GRAY
  ) {
    page.drawRectangle({ x, y: yPos, width: w, height: h, color });
  }

  // ── Clinic Header ──
  text(MARGIN, y, clinic.name, { font: bold, size: 16 });
  y -= 16;

  const addressParts = [
    clinic.address_street,
    [clinic.address_city, clinic.address_state].filter(Boolean).join(", "),
    clinic.address_zip,
  ].filter(Boolean);
  if (addressParts.length > 0) {
    text(MARGIN, y, addressParts.join(" · "), { size: 8, color: GRAY });
    y -= 12;
  }

  const contactParts = [
    clinic.phone,
    clinic.npi ? `NPI: ${clinic.npi}` : null,
    clinic.tax_id ? `Tax ID: ${clinic.tax_id}` : null,
  ].filter(Boolean);
  if (contactParts.length > 0) {
    text(MARGIN, y, contactParts.join(" · "), { size: 8, color: GRAY });
    y -= 12;
  }

  // Title
  y -= 8;
  text(PAGE_W - MARGIN - bold.widthOfTextAtSize("SUPERBILL", 14), y, "SUPERBILL", {
    font: bold,
    size: 14,
    color: GRAY,
  });
  const refId = claim.id.slice(0, 8).toUpperCase();
  text(
    PAGE_W - MARGIN - regular.widthOfTextAtSize(`Ref: ${refId}`, 8),
    y - 14,
    `Ref: ${refId}`,
    { size: 8, color: GRAY }
  );

  y -= 8;
  hLine(y);
  y -= 20;

  // ── Patient Information ──
  text(MARGIN, y, "PATIENT INFORMATION", { font: bold, size: 9, color: GRAY });
  y -= 16;

  const labelX = MARGIN;
  const valX = MARGIN + 110;
  const col2LabelX = MARGIN + CONTENT_W / 2;
  const col2ValX = col2LabelX + 110;

  // Row 1: Name + DOB
  text(labelX, y, "Patient Name", { size: 8, color: GRAY });
  text(valX, y, `${patient.first_name} ${patient.last_name}`, { font: bold, size: 9 });
  text(col2LabelX, y, "Date of Birth", { size: 8, color: GRAY });
  text(col2ValX, y, formatDate(patient.date_of_birth), { size: 9 });
  y -= 16;

  // Row 2: Member ID + Insurance
  text(labelX, y, "Member ID", { size: 8, color: GRAY });
  text(valX, y, patient.insurance_member_id || "—", { font: mono, size: 9 });
  text(col2LabelX, y, "Insurance", { size: 8, color: GRAY });
  // Use payer from the claim input data; CMS1500Input doesn't have payer directly
  // but we can extract it from the input context. For now use what's in the mapper.
  y -= 16;

  // Row 3: Address
  const patientAddr = [
    patient.address_street,
    [patient.address_city, patient.address_state].filter(Boolean).join(", "),
    patient.address_zip,
  ]
    .filter(Boolean)
    .join(", ");
  if (patientAddr) {
    text(labelX, y, "Address", { size: 8, color: GRAY });
    text(valX, y, patientAddr, { size: 9 });
    y -= 16;
  }

  y -= 8;
  hLine(y);
  y -= 20;

  // ── Service Details ──
  text(MARGIN, y, "SERVICE DETAILS", { font: bold, size: 9, color: GRAY });
  y -= 16;

  // Table header
  const tableY = y;
  rect(MARGIN, tableY - 4, CONTENT_W, 18, LIGHT_GRAY);

  const cols = [
    { label: "Date of Service", x: MARGIN + 4, w: 100 },
    { label: "CPT Code", x: MARGIN + 108, w: 70 },
    { label: "Modifiers", x: MARGIN + 182, w: 60 },
    { label: "Diagnosis (ICD-10)", x: MARGIN + 246, w: 110 },
    { label: "Units", x: MARGIN + 360, w: 40 },
    { label: "Charge", x: MARGIN + 420, w: 96 },
  ];

  for (const col of cols) {
    text(col.x, tableY, col.label, { font: bold, size: 7, color: GRAY });
  }

  y = tableY - 22;
  hLine(y + 4);

  // Service line data
  text(cols[0].x, y, formatDate(claim.date_of_service), { size: 9 });
  text(cols[1].x, y, claim.cpt_code, { font: mono, size: 9 });
  text(cols[2].x, y, claim.modifiers || "", { font: mono, size: 9 });
  text(cols[3].x, y, claim.diagnosis_code, { font: mono, size: 9 });
  text(cols[4].x, y, String(claim.service_units ?? 1), { size: 9 });

  const chargeStr = `$${Number(claim.charge_amount).toFixed(2)}`;
  const chargeWidth = bold.widthOfTextAtSize(chargeStr, 9);
  text(MARGIN + CONTENT_W - chargeWidth - 4, y, chargeStr, {
    font: bold,
    size: 9,
  });

  y -= 20;
  hLine(y + 4);

  // Total row
  y -= 4;
  text(cols[4].x - 40, y, "TOTAL", { font: bold, size: 9 });
  const totalStr = `$${Number(claim.charge_amount).toFixed(2)}`;
  const totalWidth = bold.widthOfTextAtSize(totalStr, 10);
  text(MARGIN + CONTENT_W - totalWidth - 4, y, totalStr, {
    font: bold,
    size: 10,
  });

  y -= 24;
  hLine(y + 4);
  y -= 20;

  // ── Provider Information ──
  text(MARGIN, y, "PROVIDER INFORMATION", { font: bold, size: 9, color: GRAY });
  y -= 16;

  text(labelX, y, "Rendering Provider", { size: 8, color: GRAY });
  text(
    valX,
    y,
    claim.rendering_provider_name || clinic.name,
    { size: 9 }
  );
  y -= 16;

  if (claim.rendering_provider_npi || clinic.npi) {
    text(labelX, y, "Provider NPI", { size: 8, color: GRAY });
    text(valX, y, claim.rendering_provider_npi || clinic.npi || "", {
      font: mono,
      size: 9,
    });
    y -= 16;
  }

  text(labelX, y, "Place of Service", { size: 8, color: GRAY });
  text(valX, y, claim.place_of_service || "11", { font: mono, size: 9 });

  // ── Signature Lines ──
  y -= 48;
  hLine(y);
  y -= 4;
  text(MARGIN, y, "Provider Signature", { size: 8, color: GRAY });
  text(MARGIN + CONTENT_W / 2 + 20, y, "Date", { size: 8, color: GRAY });

  // Draw signature line for date
  page.drawLine({
    start: { x: MARGIN + CONTENT_W / 2 + 20, y: y + 14 },
    end: { x: PAGE_W - MARGIN, y: y + 14 },
    thickness: 0.5,
    color: BORDER,
  });

  // ── Footer ──
  const footerY = MARGIN + 8;
  const now = new Date().toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
  text(MARGIN, footerY, `Generated by Oonra · ${now}`, {
    size: 7,
    color: GRAY,
  });
  const refFooter = refId;
  text(
    PAGE_W - MARGIN - regular.widthOfTextAtSize(refFooter, 7),
    footerY,
    refFooter,
    { size: 7, color: GRAY, font: mono }
  );

  return doc.save();
}
