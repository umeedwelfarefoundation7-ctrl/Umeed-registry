import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import type {
  LedgerReportData,
  FinanceDonation,
  FinanceVoucher,
  FinanceDonor,
} from "@/types/finance";
import { formatPKR } from "@/lib/financeService";

// -----------------------------------------------------------------------------
// Shared PDF utilities and theme
// -----------------------------------------------------------------------------

type RGB = [number, number, number];

const THEME = {
  plum: [58, 15, 52] as RGB,
  gold: [234, 170, 0] as RGB,
  slate: [51, 65, 85] as RGB,
  muted: [110, 120, 135] as RGB,
  light: [241, 245, 249] as RGB,
  border: [210, 215, 225] as RGB,
  white: [255, 255, 255] as RGB,
  ink: [40, 40, 40] as RGB,
};

const PAGE_MARGIN = 14;
const FOOTER_HEIGHT = 12;
let cachedLogoBase64: string | null = null;
let logoLoadPromise: Promise<string | null> | null = null;

const asText = (value: unknown, fallback = "-"): string => {
  if (value === null || value === undefined || value === "") return fallback;
  return String(value);
};

const money = (value: unknown): string => {
  const amount = Number(value ?? 0);
  return Number.isFinite(amount)
    ? amount.toLocaleString("en-PK", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })
    : "0.00";
};

const setText = (doc: jsPDF, color: RGB) =>
  doc.setTextColor(color[0], color[1], color[2]);

const setFill = (doc: jsPDF, color: RGB) =>
  doc.setFillColor(color[0], color[1], color[2]);

const setDraw = (doc: jsPDF, color: RGB) =>
  doc.setDrawColor(color[0], color[1], color[2]);

function addTopStripe(doc: jsPDF, height = 7): void {
  const width = doc.internal.pageSize.getWidth();
  setFill(doc, THEME.plum);
  doc.rect(0, 0, width, height, "F");
}

function addLogo(
  doc: jsPDF,
  logo: string | null,
  x: number,
  y: number,
  size = 16,
): boolean {
  if (!logo) return false;
  try {
    doc.addImage(logo, "PNG", x, y, size, size);
    return true;
  } catch {
    return false;
  }
}

function addFooter(
  doc: jsPDF,
  organization = "UMEED Welfare Foundation",
): void {
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const totalPages = doc.getNumberOfPages();
  const generatedAt = new Date().toLocaleString("en-PK");

  for (let page = 1; page <= totalPages; page += 1) {
    doc.setPage(page);
    setDraw(doc, THEME.border);
    doc.setLineWidth(0.25);
    doc.line(
      PAGE_MARGIN,
      pageHeight - FOOTER_HEIGHT,
      pageWidth - PAGE_MARGIN,
      pageHeight - FOOTER_HEIGHT,
    );
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7);
    setText(doc, THEME.muted);
    doc.text(
      `${organization} | Generated ${generatedAt} | Page ${page} of ${totalPages}`,
      pageWidth / 2,
      pageHeight - 6,
      { align: "center", maxWidth: pageWidth - 2 * PAGE_MARGIN },
    );
  }
}

function addOrganizationHeader(
  doc: jsPDF,
  logo: string | null,
  options: {
    title: string;
    reference: string;
    dateLine: string;
    subtitle?: string;
    compact?: boolean;
  },
): number {
  const pageWidth = doc.internal.pageSize.getWidth();
  const left = PAGE_MARGIN;
  const right = pageWidth - PAGE_MARGIN;
  const compact = options.compact ?? false;
  const logoSize = compact ? 13 : 16;
  const logoAdded = addLogo(doc, logo, left, compact ? 10 : 11, logoSize);
  const textLeft = logoAdded ? left + logoSize + 5 : left;
  const headerRightWidth = compact ? 58 : 65;
  const leftWidth = Math.max(45, right - textLeft - headerRightWidth - 5);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(compact ? 10.5 : 13);
  setText(doc, THEME.plum);
  doc.text("UMEED WELFARE FOUNDATION", textLeft, compact ? 16 : 17, {
    maxWidth: leftWidth,
  });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(compact ? 6.5 : 7.5);
  setText(doc, THEME.slate);
  doc.text(
    options.subtitle ?? "Hemophilia Clinical & Welfare Registry",
    textLeft,
    compact ? 20 : 22,
    { maxWidth: leftWidth },
  );

  doc.setFont("helvetica", "bold");
  doc.setFontSize(compact ? 8 : 10);
  setText(doc, THEME.gold);
  doc.text(options.title, right, compact ? 15 : 17, {
    align: "right",
    maxWidth: headerRightWidth,
  });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(compact ? 6.8 : 7.5);
  setText(doc, THEME.slate);
  doc.text(options.reference, right, compact ? 20 : 22, {
    align: "right",
    maxWidth: headerRightWidth,
  });
  doc.text(options.dateLine, right, compact ? 24 : 27, {
    align: "right",
    maxWidth: headerRightWidth,
  });

  const dividerY = compact ? 29 : 32;
  setDraw(doc, THEME.border);
  doc.setLineWidth(0.4);
  doc.line(left, dividerY, right, dividerY);
  return dividerY + 5;
}

function addSignatureBlock(
  doc: jsPDF,
  y: number,
  labels: string[],
  options: { bottomMargin?: number; fontSize?: number } = {},
): void {
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = PAGE_MARGIN + 4;
  const available = pageWidth - margin * 2;
  const gap = 8;
  const count = labels.length;
  const columnWidth = (available - gap * (count - 1)) / count;
  const blockHeight = 18;
  const safeBottom = pageHeight - (options.bottomMargin ?? 20);

  if (y + blockHeight > safeBottom) {
    doc.addPage();
    y = 28;
  }

  labels.forEach((label, index) => {
    const x = margin + index * (columnWidth + gap);
    const center = x + columnWidth / 2;
    setDraw(doc, THEME.muted);
    doc.setLineWidth(0.35);
    doc.line(x, y + 7, x + columnWidth, y + 7);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(options.fontSize ?? 7);
    setText(doc, THEME.slate);
    const lines = doc.splitTextToSize(label, columnWidth);
    doc.text(lines, center, y + 11, { align: "center" });
  });
}

function addSectionCard(
  doc: jsPDF,
  x: number,
  y: number,
  width: number,
  height: number,
): void {
  setFill(doc, THEME.light);
  doc.roundedRect(x, y, width, height, 2, 2, "F");
}

// -----------------------------------------------------------------------------
// Logo loading
// -----------------------------------------------------------------------------

export async function getLogoBase64(): Promise<string | null> {
  if (cachedLogoBase64) return cachedLogoBase64;
  if (typeof window === "undefined") return null;
  if (logoLoadPromise) return logoLoadPromise;

  logoLoadPromise = (async () => {
    try {
      const response = await fetch("/logo.png", { cache: "force-cache" });
      if (!response.ok) return null;

      const blob = await response.blob();
      const result = await new Promise<string | null>((resolve) => {
        const reader = new FileReader();
        reader.onload = () =>
          resolve(typeof reader.result === "string" ? reader.result : null);
        reader.onerror = () => resolve(null);
        reader.readAsDataURL(blob);
      });

      cachedLogoBase64 = result;
      return result;
    } catch {
      return null;
    } finally {
      logoLoadPromise = null;
    }
  })();

  return logoLoadPromise;
}

/**
 * PDF storage remains disabled. The generated PDF is returned to the caller
 * for browser download/preview; no Supabase upload is performed.
 */
export async function uploadPDFToStorage(
  _pdfBlob: Blob,
  _fileName: string,
): Promise<{ success: boolean; storagePath?: string; error?: string }> {
  return { success: true };
}

export function downloadPDF(doc: jsPDF, fileName: string): void {
  const safeName = fileName.toLowerCase().endsWith(".pdf")
    ? fileName
    : `${fileName}.pdf`;
  doc.save(safeName);
}

export function openPDFInNewTab(doc: jsPDF): void {
  if (typeof window === "undefined") return;

  const blobUrl = URL.createObjectURL(doc.output("blob"));
  window.open(blobUrl, "_blank");

  // Revoke after the browser has had time to load the document.
  window.setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000);
}

// -----------------------------------------------------------------------------
// 1. General ledger PDF
// -----------------------------------------------------------------------------

export async function generateLedgerPDF(
  data: LedgerReportData,
  generatedByName = "Finance Officer",
): Promise<{ doc: jsPDF; blob: Blob }> {
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const logo = await getLogoBase64();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const left = PAGE_MARGIN;
  const right = pageWidth - PAGE_MARGIN;
  const contentWidth = pageWidth - PAGE_MARGIN * 2;

  addTopStripe(doc);
  let y = addOrganizationHeader(doc, logo, {
    title: asText(data.title, "GENERAL LEDGER").toUpperCase(),
    reference: `Report No: ${asText(data.report_no)}`,
    dateLine: `${asText(data.date_from)} to ${asText(data.date_to)}`,
    subtitle: "Financial Accounting Department | Registered Charity",
  });

  // Filters and account context use a two-column layout with independent widths.
  const cardY = y;
  const cardH = 27;
  addSectionCard(doc, left, cardY, contentWidth, cardH);

  const half = contentWidth / 2;
  const accountText = data.account
    ? `${data.account.account_code} - ${data.account.account_name} (${String(data.account.account_type).toUpperCase()})`
    : "All Accounts Combined";
  const fundText = data.fund
    ? `${data.fund.fund_name} (${String(data.fund.fund_type).toUpperCase()}${data.fund.is_restricted ? " - Restricted" : " - General"})`
    : "All Funds (General & Restricted)";

  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  setText(doc, THEME.plum);
  doc.text("ACCOUNT / FILTER SPECIFICATIONS", left + 4, cardY + 6);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(7);
  setText(doc, THEME.slate);
  doc.text(
    doc.splitTextToSize(`Account: ${accountText}`, half - 10),
    left + 4,
    cardY + 12,
  );
  doc.text(
    doc.splitTextToSize(`Fund: ${fundText}`, half - 10),
    left + 4,
    cardY + 19,
  );

  const metricX = left + half + 3;
  const metricWidth = half - 8;
  const metrics = [
    ["Opening", formatPKR(data.opening_balance)],
    ["Period Debit", formatPKR(data.total_debit)],
    ["Period Credit", formatPKR(data.total_credit)],
    ["Closing", formatPKR(data.closing_balance)],
  ];
  metrics.forEach(([label, value], index) => {
    const column = index % 2;
    const row = Math.floor(index / 2);
    const x = metricX + column * (metricWidth / 2);
    const baseline = cardY + 11 + row * 9;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7);
    setText(doc, index === 3 ? THEME.gold : THEME.plum);
    doc.text(`${label}:`, x, baseline);
    doc.setFont("helvetica", "normal");
    setText(doc, THEME.slate);
    doc.text(value, x + 20, baseline, { maxWidth: metricWidth / 2 - 23 });
  });

  const tableStartY = cardY + cardH + 5;
  const tableRows = (data.entries ?? []).map((entry) => [
    asText(entry.transaction_date),
    asText(entry.voucher_no),
    asText(entry.voucher_type).toUpperCase(),
    asText(entry.description),
    asText(entry.fund_name),
    Number(entry.debit) > 0 ? money(entry.debit) : "-",
    Number(entry.credit) > 0 ? money(entry.credit) : "-",
    money(entry.balance_after),
  ]);

  autoTable(doc, {
    head: [
      [
        "Date",
        "Voucher #",
        "Type",
        "Description",
        "Fund",
        "Debit (PKR)",
        "Credit (PKR)",
        "Balance (PKR)",
      ],
    ],
    body: tableRows,
    startY: tableStartY,
    theme: "striped",
    margin: { left, right: PAGE_MARGIN, top: 12, bottom: FOOTER_HEIGHT + 5 },
    showHead: "everyPage",
    styles: {
      font: "helvetica",
      fontSize: 7,
      cellPadding: 2,
      overflow: "linebreak",
      valign: "middle",
      textColor: THEME.ink,
      lineColor: THEME.border,
      lineWidth: 0.1,
    },
    headStyles: {
      fillColor: THEME.plum,
      textColor: THEME.white,
      fontStyle: "bold",
      fontSize: 7,
    },
    columnStyles: {
      0: { cellWidth: 23 },
      1: { cellWidth: 27 },
      2: { cellWidth: 19 },
      3: { cellWidth: "auto", minCellWidth: 48 },
      4: { cellWidth: 28 },
      5: { cellWidth: 29, halign: "right" },
      6: { cellWidth: 29, halign: "right" },
      7: { cellWidth: 31, halign: "right" },
    },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    didDrawPage: (data) => {
      // Keep the branded stripe on continuation pages too.
      if (data.pageNumber > 1) addTopStripe(doc);
    },
  });

  const lastTableY =
    (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable
      ?.finalY ?? tableStartY;
  let summaryY = lastTableY + 7;

  if (summaryY + 14 > pageHeight - FOOTER_HEIGHT - 5) {
    doc.addPage();
    summaryY = 24;
  }

  addSectionCard(doc, left, summaryY, contentWidth, 12);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  setText(doc, THEME.plum);
  doc.text("LEDGER TOTALS", left + 4, summaryY + 7.5);
  doc.setFont("helvetica", "normal");
  setText(doc, THEME.slate);
  doc.text(`Debits: ${formatPKR(data.total_debit)}`, left + 43, summaryY + 7.5);
  doc.text(
    `Credits: ${formatPKR(data.total_credit)}`,
    left + 105,
    summaryY + 7.5,
  );
  doc.setFont("helvetica", "bold");
  setText(doc, THEME.gold);
  doc.text(
    `Closing: ${formatPKR(data.closing_balance)}`,
    right - 4,
    summaryY + 7.5,
    {
      align: "right",
    },
  );

  addSignatureBlock(doc, summaryY + 19, [
    `Prepared By\n${generatedByName || "Finance Officer"}`,
    "Verified / Internal Auditor\nAccounts Department",
    "Authorized Signatory\nExecutive Committee / Trustee",
  ]);
  addFooter(doc);

  return { doc, blob: doc.output("blob") };
}

// -----------------------------------------------------------------------------
// 2. Official donation receipt PDF
// -----------------------------------------------------------------------------

export async function generateDonationReceiptPDF(
  donation: FinanceDonation,
  donor?: FinanceDonor | null,
): Promise<{ doc: jsPDF; blob: Blob }> {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a5" });
  const logo = await getLogoBase64();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const left = 12;
  const right = pageWidth - 12;
  const contentWidth = pageWidth - 24;

  addTopStripe(doc, 6);
  const headerBottom = addOrganizationHeader(doc, logo, {
    title: "DONATION RECEIPT",
    reference: `Receipt: ${asText(donation.receipt_no)}`,
    dateLine: `Date: ${asText(donation.donation_date)}`,
    subtitle: "Official charitable donation receipt",
    compact: true,
  });

  const donorName =
    donor?.donor_name || donation.donor?.donor_name || "Anonymous Donor";
  const donorContact =
    donor?.phone || donor?.email || donation.donor?.phone || "-";
  const donorCnic = donor?.cnic || donation.donor?.cnic || "-";
  const details: Array<[string, string]> = [
    ["Received with thanks from", donorName],
    ["Donor contact", donorContact],
    ["CNIC", donorCnic],
    ["Donation classification", asText(donation.donation_type).toUpperCase()],
    ["Allocated fund", donation.fund?.fund_name || "General Fund"],
    ["Amount received", formatPKR(donation.amount)],
    [
      "Payment method",
      `${asText(donation.payment_method, "N/A").toUpperCase()}${
        donation.reference_no ? ` (Ref: ${donation.reference_no})` : ""
      }`,
    ],
    [
      "Project / notes",
      donation.project_name ||
        donation.notes ||
        "Zakat & Medical Assistance for Hemophilia Patients",
    ],
    [
      "Associated voucher",
      donation.voucher?.voucher_no ||
        (donation.receipt_no ? `RV-${donation.receipt_no.slice(4)}` : "-"),
    ],
  ];

  const tableY = headerBottom + 5;
  autoTable(doc, {
    body: details.map(([label, value]) => [label, value]),
    startY: tableY,
    theme: "plain",
    margin: { left, right: 12, bottom: 25 },
    styles: {
      font: "helvetica",
      fontSize: 7.4,
      cellPadding: { top: 3, right: 2.5, bottom: 3, left: 2.5 },
      overflow: "linebreak",
      valign: "middle",
      textColor: THEME.slate,
      lineColor: THEME.border,
      lineWidth: 0.15,
    },
    columnStyles: {
      0: {
        cellWidth: 48,
        fontStyle: "bold",
        textColor: THEME.plum,
        fillColor: THEME.light,
      },
      1: { cellWidth: "auto" },
    },
    didParseCell: (hook) => {
      if (
        hook.section === "body" &&
        hook.row.index === 5 &&
        hook.column.index === 1
      ) {
        hook.cell.styles.fontStyle = "bold";
        hook.cell.styles.textColor = THEME.gold;
        hook.cell.styles.fontSize = 9;
      }
    },
  });

  const detailsBottom =
    (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable
      ?.finalY ?? tableY;
  let signatureY = detailsBottom + 12;

  if (signatureY + 25 > pageHeight - 12) {
    doc.addPage();
    signatureY = 25;
  }

  addSignatureBlock(
    doc,
    signatureY,
    ["Received By", "Authorized Finance Seal / Signature"],
    { fontSize: 6.8 },
  );

  const noticeY = Math.min(signatureY + 28, pageHeight - 17);
  doc.setFont("helvetica", "italic");
  doc.setFontSize(6.2);
  setText(doc, THEME.muted);
  const notice =
    "Computer-generated receipt issued by Umeed Welfare Foundation. Please retain this receipt for your records.";
  doc.text(doc.splitTextToSize(notice, contentWidth), pageWidth / 2, noticeY, {
    align: "center",
  });

  addFooter(doc);
  return { doc, blob: doc.output("blob") };
}

// -----------------------------------------------------------------------------
// 3. Official voucher PDF (RV, PV, CV, JV)
// -----------------------------------------------------------------------------

export async function generateVoucherPDF(
  voucher: FinanceVoucher,
): Promise<{ doc: jsPDF; blob: Blob }> {
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const logo = await getLogoBase64();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const left = PAGE_MARGIN;
  const right = pageWidth - PAGE_MARGIN;
  const contentWidth = pageWidth - PAGE_MARGIN * 2;

  const voucherType =
    voucher.voucher_type === "receipt"
      ? "RECEIPT VOUCHER (RV)"
      : voucher.voucher_type === "payment"
        ? "PAYMENT VOUCHER (PV)"
        : voucher.voucher_type === "contra"
          ? "CONTRA VOUCHER (CV)"
          : "JOURNAL VOUCHER (JV)";

  addTopStripe(doc);
  let y = addOrganizationHeader(doc, logo, {
    title: voucherType,
    reference: `Voucher No: ${asText(voucher.voucher_no)}`,
    dateLine: `Date: ${asText(voucher.transaction_date)}`,
    subtitle: "Standard Double-Entry Financial Accounting System",
  });

  // Metadata is arranged in separate columns to prevent long text from colliding.
  const metadataY = y;
  const metadataH = 25;
  addSectionCard(doc, left, metadataY, contentWidth, metadataH);
  const col1 = left + 4;
  const col2 = left + contentWidth * 0.37;
  const col3 = left + contentWidth * 0.68;
  const colWidth1 = contentWidth * 0.32;
  const colWidth2 = contentWidth * 0.27;
  const colWidth3 = contentWidth * 0.28;

  const metadata = [
    {
      x: col1,
      width: colWidth1,
      rows: [
        ["Description", asText(voucher.description)],
        ["Source module", asText(voucher.source_module).toUpperCase()],
      ],
    },
    {
      x: col2,
      width: colWidth2,
      rows: [
        ["Payment method", asText(voucher.payment_method, "N/A").toUpperCase()],
        ["Reference no", asText(voucher.reference_no)],
      ],
    },
    {
      x: col3,
      width: colWidth3,
      rows: [
        ["Status", asText(voucher.status).toUpperCase()],
        [
          "Total debit",
          formatPKR(
            (voucher.lines || []).reduce(
              (sum, line) => sum + Number(line.debit || 0),
              0,
            ),
          ),
        ],
      ],
    },
  ];

  metadata.forEach((group) => {
    group.rows.forEach(([label, value], index) => {
      const baseline = metadataY + 9 + index * 9;
      doc.setFont("helvetica", "bold");
      doc.setFontSize(7);
      setText(doc, THEME.plum);
      doc.text(`${label}:`, group.x, baseline);
      doc.setFont("helvetica", "normal");
      setText(doc, label === "Total debit" ? THEME.gold : THEME.slate);
      doc.text(
        doc.splitTextToSize(value, group.width - 20),
        group.x + 20,
        baseline,
        {
          maxWidth: group.width - 20,
        },
      );
    });
  });

  const voucherRows = (voucher.lines || []).map((line, index) => {
    const legacyLine = line as typeof line & {
      chart_of_accounts?: { account_code?: string; account_name?: string };
      finance_funds?: { fund_name?: string };
    };

    return [
      String(index + 1),
      line.account?.account_code ||
        legacyLine.chart_of_accounts?.account_code ||
        "-",
      line.account?.account_name ||
        legacyLine.chart_of_accounts?.account_name ||
        "Account Line",
      line.fund?.fund_name || legacyLine.finance_funds?.fund_name || "-",
      asText(line.description),
      Number(line.debit || 0) > 0 ? money(line.debit) : "-",
      Number(line.credit || 0) > 0 ? money(line.credit) : "-",
    ];
  });

  const tableY = metadataY + metadataH + 5;
  autoTable(doc, {
    head: [
      [
        "#",
        "Account Code",
        "Account Name",
        "Fund",
        "Line Description",
        "Debit (PKR)",
        "Credit (PKR)",
      ],
    ],
    body: voucherRows,
    startY: tableY,
    theme: "striped",
    margin: { left, right: PAGE_MARGIN, top: 12, bottom: FOOTER_HEIGHT + 5 },
    showHead: "everyPage",
    styles: {
      font: "helvetica",
      fontSize: 7.2,
      cellPadding: 2.2,
      overflow: "linebreak",
      valign: "middle",
      textColor: THEME.ink,
      lineColor: THEME.border,
      lineWidth: 0.1,
    },
    headStyles: {
      fillColor: THEME.plum,
      textColor: THEME.white,
      fontStyle: "bold",
      fontSize: 7.2,
    },
    columnStyles: {
      0: { cellWidth: 10, halign: "center" },
      1: { cellWidth: 30 },
      2: { cellWidth: 48 },
      3: { cellWidth: 35 },
      4: { cellWidth: "auto", minCellWidth: 55 },
      5: { cellWidth: 34, halign: "right" },
      6: { cellWidth: 34, halign: "right" },
    },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    didDrawPage: (data) => {
      if (data.pageNumber > 1) addTopStripe(doc);
    },
  });

  const tableBottom =
    (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable
      ?.finalY ?? tableY;
  let signatureY = tableBottom + 14;

  if (signatureY + 20 > pageHeight - FOOTER_HEIGHT - 4) {
    doc.addPage();
    signatureY = 25;
  }

  addSignatureBlock(doc, signatureY, [
    "Prepared By",
    "Verified / Accountant",
    "Approved & Posted By",
  ]);

  addFooter(doc);
  return { doc, blob: doc.output("blob") };
}
