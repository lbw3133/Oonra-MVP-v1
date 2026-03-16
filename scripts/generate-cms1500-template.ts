/**
 * Generates a blank CMS-1500 form template PDF.
 * Run once with: npx tsx scripts/generate-cms1500-template.ts
 *
 * The output is saved to public/cms1500-template.pdf
 * and also exported as a base64 string in src/lib/cms1500-template.ts
 * for reliable bundling.
 *
 * The template reproduces the standard CMS-1500 (02/12) form layout
 * with labeled boxes at the correct positions. The renderer overlays
 * claim data at these known coordinates.
 */

import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { writeFileSync } from "fs";
import { resolve } from "path";

// CMS-1500 uses a slightly smaller page (8.5 x 11, 612 x 792 pt)
const W = 612;
const H = 792;

// Colors
const BLACK = rgb(0, 0, 0);
const DARK = rgb(0.2, 0.2, 0.2);
const LABEL_COLOR = rgb(0.35, 0.35, 0.35);
const LINE = rgb(0.55, 0.55, 0.55);
const LIGHT_BG = rgb(0.95, 0.95, 0.97);
const RED_LABEL = rgb(0.7, 0.1, 0.1);

async function main() {
  const doc = await PDFDocument.create();
  const page = doc.addPage([W, H]);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);

  // Margins
  const L = 28; // left margin
  const R = W - 28; // right edge
  const MID = (L + R) / 2; // center line ~306

  // ---- HELPERS ----

  function hline(y: number, x1 = L, x2 = R, thickness = 0.5) {
    page.drawLine({ start: { x: x1, y }, end: { x: x2, y }, thickness, color: LINE });
  }

  function vline(x: number, y1: number, y2: number, thickness = 0.5) {
    page.drawLine({ start: { x, y: y1 }, end: { x, y: y2 }, thickness, color: LINE });
  }

  function label(text: string, x: number, y: number, size = 5.5, color = LABEL_COLOR) {
    page.drawText(text, { x, y, size, font, color });
  }

  function boldLabel(text: string, x: number, y: number, size = 6) {
    page.drawText(text, { x, y, size, font: bold, color: DARK });
  }

  function sectionBar(y: number, text: string) {
    page.drawRectangle({ x: L, y: y - 12, width: R - L, height: 12, color: LIGHT_BG });
    page.drawLine({ start: { x: L, y }, end: { x: R, y }, thickness: 1, color: BLACK });
    page.drawLine({ start: { x: L, y: y - 12 }, end: { x: R, y: y - 12 }, thickness: 0.5, color: LINE });
    page.drawText(text, { x: L + 4, y: y - 10, size: 7, font: bold, color: RED_LABEL });
  }

  // ================================================================
  //  HEADER
  // ================================================================
  page.drawText("HEALTH INSURANCE CLAIM FORM", {
    x: L + 120, y: H - 28, size: 12, font: bold, color: BLACK,
  });
  page.drawText("APPROVED BY NATIONAL UNIFORM CLAIM COMMITTEE (NUCC) 02/12", {
    x: L + 80, y: H - 40, size: 6, font, color: LABEL_COLOR,
  });
  page.drawText("CMS-1500", {
    x: R - 70, y: H - 28, size: 10, font: bold, color: RED_LABEL,
  });
  hline(H - 44, L, R, 1.5);

  // ================================================================
  //  TOP SECTION — CARRIER / PROGRAM (Boxes 1-1a)
  // ================================================================
  const topY = H - 44;
  const row1Y = topY - 28;

  // Box labels row
  label("1. MEDICARE  MEDICAID  TRICARE  CHAMPVA  GROUP  FECA  OTHER", L + 3, topY - 10, 5);
  hline(row1Y, L, R);

  // Box 1a
  label("1a. INSURED'S I.D. NUMBER", MID + 5, topY - 10, 5.5);
  vline(MID, topY, row1Y);

  // ================================================================
  //  PATIENT / INSURED INFO (Boxes 2-11a)
  // ================================================================
  const patY = row1Y; // ~720
  const rowH = 24;

  // Row 2 / 4
  const r2 = patY;
  label("2. PATIENT'S NAME (Last Name, First Name, Middle Initial)", L + 3, r2 - 8);
  label("4. INSURED'S NAME (Last Name, First Name, Middle Initial)", MID + 5, r2 - 8);
  vline(MID, r2, r2 - rowH);
  hline(r2 - rowH);

  // Row 3 / 5
  const r3 = r2 - rowH;
  label("3. PATIENT'S BIRTH DATE", L + 3, r3 - 8);
  label("SEX", L + 150, r3 - 8);
  label("M", L + 155, r3 - 18, 6);
  label("F", L + 175, r3 - 18, 6);
  vline(MID, r3, r3 - rowH);
  label("5. PATIENT'S ADDRESS (No., Street)", MID + 5, r3 - 8);
  hline(r3 - rowH);

  // Row — Patient address line 2 / insured address
  const r4 = r3 - rowH;
  label("CITY", MID + 5, r4 - 8, 5);
  label("STATE", MID + 160, r4 - 8, 5);
  label("ZIP CODE", MID + 200, r4 - 8, 5);
  // Left side: patient status / relationship
  label("6. PATIENT RELATIONSHIP TO INSURED", L + 3, r4 - 8);
  label("Self  Spouse  Child  Other", L + 10, r4 - 18, 5.5);
  vline(MID, r4, r4 - rowH);
  hline(r4 - rowH);

  // Row — more address / insured info
  const r5 = r4 - rowH;
  label("7. INSURED'S ADDRESS (No., Street)", MID + 5, r5 - 8);
  label("CITY", L + 3, r5 - 8, 5);
  label("STATE", L + 160, r5 - 8, 5);
  label("ZIP", L + 200, r5 - 8, 5);
  label("PHONE", L + 230, r5 - 8, 5);
  vline(MID, r5, r5 - rowH);
  hline(r5 - rowH);

  // Row — insured city/state/zip + group
  const r6 = r5 - rowH;
  label("11. INSURED'S POLICY GROUP OR FECA NUMBER", L + 3, r6 - 8);
  label("CITY", MID + 5, r6 - 8, 5);
  label("STATE", MID + 160, r6 - 8, 5);
  label("ZIP", MID + 200, r6 - 8, 5);
  vline(MID, r6, r6 - rowH);
  hline(r6 - rowH);

  // Row 11a
  const r7 = r6 - rowH;
  label("11a. INSURED'S DATE OF BIRTH", L + 3, r7 - 8);
  label("SEX", L + 180, r7 - 8);
  label("11b. OTHER CLAIM ID", MID + 5, r7 - 8);
  vline(MID, r7, r7 - rowH);
  hline(r7 - rowH);

  // Rows 11c / 11d / 12 / 13 (condensed)
  const r8 = r7 - rowH;
  label("11c. INSURANCE PLAN NAME OR PROGRAM NAME", L + 3, r8 - 8);
  label("11d. IS THERE ANOTHER HEALTH BENEFIT PLAN?", MID + 5, r8 - 8);
  vline(MID, r8, r8 - rowH * 0.8);
  hline(r8 - rowH * 0.8);

  const r9 = r8 - rowH * 0.8;
  label("12. PATIENT'S OR AUTHORIZED PERSON'S SIGNATURE", L + 3, r9 - 8);
  label("13. INSURED'S OR AUTHORIZED PERSON'S SIGNATURE", MID + 5, r9 - 8);
  vline(MID, r9, r9 - rowH * 0.8);
  hline(r9 - rowH * 0.8);

  // ================================================================
  //  DIAGNOSIS (Box 21)
  // ================================================================
  const diagY = r9 - rowH * 0.8;
  sectionBar(diagY, "DIAGNOSIS OR NATURE OF ILLNESS OR INJURY");
  const diagBodyY = diagY - 12;

  label("21. DIAGNOSIS OR NATURE OF ILLNESS OR INJURY  Relate A-L to service line below (24E)", L + 3, diagBodyY - 8);
  label("ICD Ind.", R - 75, diagBodyY - 8, 5.5);
  // Diagnosis code boxes A-D
  const dxW = (R - L - 90) / 4;
  for (let i = 0; i < 4; i++) {
    const letter = String.fromCharCode(65 + i);
    const bx = L + i * dxW;
    label(`${letter}.`, bx + 3, diagBodyY - 22, 6);
    vline(bx + dxW, diagBodyY - 14, diagBodyY - 32, 0.3);
  }
  hline(diagBodyY - 32);

  // ================================================================
  //  SERVICE LINES (Box 24)
  // ================================================================
  const svcY = diagBodyY - 32;
  sectionBar(svcY, "");

  // Service line header
  const svcHeaderY = svcY - 12;
  const svcColX = [L, L + 80, L + 110, L + 200, L + 260, L + 290, L + 370, L + 400, L + 445, L + 495, R];
  const svcLabels = [
    "24A. DATE(S) OF SERVICE",
    "B.\nPOS",
    "D. PROCEDURES, SERVICES, OR SUPPLIES\n   CPT/HCPCS          MODIFIER",
    "E.\nDIAGNOSIS\nPOINTER",
    "F.\n$ CHARGES",
    "G.\nDAYS\nOR\nUNITS",
    "H.\nEPSDT",
    "I.\nID.\nQUAL.",
    "J.\nRENDERING\nPROVIDER ID. #",
    "",
  ];

  for (let i = 0; i < svcColX.length - 1; i++) {
    const colLabel = svcLabels[i].split("\n")[0];
    label(colLabel, svcColX[i] + 2, svcHeaderY - 8, 4.5);
    vline(svcColX[i], svcHeaderY, svcHeaderY - 16, 0.3);
  }
  vline(R, svcHeaderY, svcHeaderY - 16, 0.3);
  hline(svcHeaderY - 16);

  // 6 service line rows
  const svcLineH = 20;
  for (let row = 0; row < 6; row++) {
    const lineY = svcHeaderY - 16 - row * svcLineH;
    hline(lineY - svcLineH);
    label(String(row + 1) + ".", L + 2, lineY - 12, 5, LABEL_COLOR);
    for (let i = 0; i < svcColX.length; i++) {
      vline(svcColX[i], lineY, lineY - svcLineH, 0.3);
    }
  }

  // ================================================================
  //  TOTALS / BOTTOM (Boxes 25-33)
  // ================================================================
  const bottomY = svcHeaderY - 16 - 6 * svcLineH;
  sectionBar(bottomY, "");
  const btmY = bottomY - 12;

  // Row: 25 / 26 / 27 / 28 / 29
  label("25. FEDERAL TAX I.D. NUMBER", L + 3, btmY - 8, 5);
  const q1 = L + (R - L) * 0.2;
  const q2 = L + (R - L) * 0.4;
  const q3 = L + (R - L) * 0.6;
  const q4 = L + (R - L) * 0.8;
  vline(q1, btmY, btmY - 22);
  label("26. PATIENT'S ACCOUNT NO.", q1 + 3, btmY - 8, 5);
  vline(q2, btmY, btmY - 22);
  label("27. ACCEPT ASSIGNMENT?", q2 + 3, btmY - 8, 5);
  vline(q3, btmY, btmY - 22);
  label("28. TOTAL CHARGE", q3 + 3, btmY - 8, 5);
  label("$", q3 + 5, btmY - 18, 7);
  vline(q4, btmY, btmY - 22);
  label("29. AMOUNT PAID", q4 + 3, btmY - 8, 5);
  hline(btmY - 22);

  // Row: 31 / 32 / 33
  const provY = btmY - 22;
  const thirdW = (R - L) / 3;
  label("31. SIGNATURE OF PHYSICIAN OR SUPPLIER", L + 3, provY - 8, 5);
  vline(L + thirdW, provY, provY - 42);
  label("32. SERVICE FACILITY LOCATION INFORMATION", L + thirdW + 3, provY - 8, 5);
  vline(L + thirdW * 2, provY, provY - 42);
  label("33. BILLING PROVIDER INFO & PH #", L + thirdW * 2 + 3, provY - 8, 5);

  // Sub-rows for NPI / taxonomy
  const npiY = provY - 28;
  hline(npiY, L + thirdW, R, 0.3);
  label("a. NPI", L + thirdW + 3, npiY - 8, 5);
  label("b.", L + thirdW + 70, npiY - 8, 5);
  vline(L + thirdW * 2, npiY, npiY - 14);
  label("a. NPI", L + thirdW * 2 + 3, npiY - 8, 5);
  label("b. TAXONOMY", L + thirdW * 2 + 70, npiY - 8, 5);

  hline(provY - 42);

  // ---- FOOTER ----
  const footY = provY - 42;
  page.drawText("NUCC Instruction Manual available at: www.nucc.org", {
    x: L + 3, y: footY - 12, size: 5, font, color: LABEL_COLOR,
  });
  page.drawText("APPROVED OMB-0938-1197 FORM 1500 (02-12)", {
    x: R - 200, y: footY - 12, size: 5, font, color: LABEL_COLOR,
  });

  // ---- BORDER ----
  page.drawRectangle({
    x: L, y: footY - 16, width: R - L, height: H - 20 - (footY - 16),
    borderColor: LINE, borderWidth: 0.75,
  });

  // Save
  const bytes = await doc.save();
  const root = process.cwd();
  const publicPath = resolve(root, "public/cms1500-template.pdf");
  writeFileSync(publicPath, bytes);
  console.log(`Template written to ${publicPath} (${bytes.length} bytes)`);

  // Also generate base64 TypeScript module for bundling
  const b64 = Buffer.from(bytes).toString("base64");
  const tsContent = `// Auto-generated CMS-1500 blank template. Do not edit manually.\n// Regenerate with: npx tsx scripts/generate-cms1500-template.ts\nexport const CMS1500_TEMPLATE_BASE64 = "${b64}";\n`;
  const tsPath = resolve(root, "src/lib/cms1500-template.ts");
  writeFileSync(tsPath, tsContent);
  console.log(`TypeScript module written to ${tsPath}`);
}

main().catch(console.error);
