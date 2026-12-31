export interface InventoryImportIssue {
  rowNumber: number;
  sku: string;
  message: string;
}

export interface InventoryImportRowPreview {
  rowNumber: number;
  sku: string;
  pricePkr: number;
  stock: number;
  status: "new" | "existing";
}

export interface InventoryImportPreviewResult {
  totalRows: number;
  validCount: number;
  errorCount: number;
  validRows: InventoryImportRowPreview[];
  issues: InventoryImportIssue[];
  wroteToDatabase: false;
}

function splitCsvLine(line: string): string[] {
  const fields: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      fields.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  fields.push(current.trim());
  return fields;
}

/**
 * Preview-only CSV import checker (Task 4.2).
 * Accepts either full catalog CSV (`sku,price_pkr,stock,...`) or minimal stock CSV (`sku,stock,price_pkr`).
 * Reports duplicate SKUs and invalid rows without writing anything to the database.
 */
export function previewInventoryCsv(
  csvText: string,
  existingSkus: Set<string> = new Set(),
): InventoryImportPreviewResult {
  const rawLines = csvText
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (rawLines.length < 2) {
    return {
      totalRows: 0,
      validCount: 0,
      errorCount: 1,
      validRows: [],
      issues: [
        {
          rowNumber: 1,
          sku: "",
          message: "CSV must include a header row and at least one data row.",
        },
      ],
      wroteToDatabase: false,
    };
  }

  const headers = splitCsvLine(rawLines[0]).map((h) => h.toLowerCase());
  const skuIdx = headers.indexOf("sku");
  const stockIdx = headers.indexOf("stock");
  const priceIdx = headers.indexOf("price_pkr");

  if (skuIdx === -1 || stockIdx === -1) {
    return {
      totalRows: rawLines.length - 1,
      validCount: 0,
      errorCount: 1,
      validRows: [],
      issues: [
        {
          rowNumber: 1,
          sku: "",
          message: 'Header row must contain at least "sku" and "stock" columns.',
        },
      ],
      wroteToDatabase: false,
    };
  }

  const seenInFile = new Set<string>();
  const validRows: InventoryImportRowPreview[] = [];
  const issues: InventoryImportIssue[] = [];

  for (let i = 1; i < rawLines.length; i += 1) {
    const rowNumber = i + 1;
    const cols = splitCsvLine(rawLines[i]);
    const sku = (cols[skuIdx] ?? "").trim().toUpperCase();
    const stockRaw = (cols[stockIdx] ?? "").trim();
    const priceRaw = priceIdx >= 0 ? (cols[priceIdx] ?? "").trim() : "0";

    const rowErrors: string[] = [];

    if (!sku || !/^[A-Z0-9-]{4,32}$/.test(sku)) {
      rowErrors.push("Invalid or missing SKU format.");
    } else if (seenInFile.has(sku)) {
      rowErrors.push(`Duplicate SKU "${sku}" in import file.`);
    } else {
      seenInFile.add(sku);
    }

    if (!/^-?\d+$/.test(stockRaw)) {
      rowErrors.push(`Stock "${stockRaw}" is not an integer.`);
    } else if (Number.parseInt(stockRaw, 10) < 0) {
      rowErrors.push(`Stock (${stockRaw}) cannot be negative.`);
    }

    let pricePkr = 0;
    if (priceIdx >= 0) {
      if (!/^\d+$/.test(priceRaw) || Number.parseInt(priceRaw, 10) <= 0) {
        rowErrors.push(`Price "${priceRaw}" must be a positive integer PKR.`);
      } else {
        pricePkr = Number.parseInt(priceRaw, 10);
      }
    }

    if (rowErrors.length > 0) {
      issues.push({
        rowNumber,
        sku,
        message: rowErrors.join(" "),
      });
    } else {
      validRows.push({
        rowNumber,
        sku,
        stock: Number.parseInt(stockRaw, 10),
        pricePkr,
        status: existingSkus.has(sku) ? "existing" : "new",
      });
    }
  }

  return {
    totalRows: rawLines.length - 1,
    validCount: validRows.length,
    errorCount: issues.length,
    validRows,
    issues,
    wroteToDatabase: false,
  };
}
