import type {
  PerjadinEntry,
  RekapitulasiMeta,
  SpreadsheetConnection,
} from '../types/perjadin';
import {
  buildDetailSheetMatrix,
  buildTemplateMatrix,
  buildTranslok524113Matrix,
  isTranslok524113,
  parseDetailSheetMatrix,
  parseTemplateSheetMatrix,
} from '../utils/perjadinLogic';

const MAIN_SHEET_TITLE = 'Rekapitulasi Perjadin';
const TRANSLOK_SHEET_TITLE = 'Translok 524113';
const DETAIL_SHEET_TITLE = 'Detail_SPM';

interface SheetMetadataResponse {
  spreadsheetId: string;
  spreadsheetUrl: string;
  properties?: { title?: string };
  sheets?: Array<{
    properties?: {
      sheetId: number;
      title: string;
    };
  }>;
}

async function sheetsFetch<T>(
  url: string,
  accessToken: string,
  init: RequestInit = {}
): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      ...(init.headers || {}),
    },
  });

  if (!res.ok) {
    let message = `Google Sheets API error (${res.status})`;
    try {
      const errBody = await res.json();
      if (errBody?.error?.message) {
        message = errBody.error.message;
      }
    } catch {
      // ignore json parse failure
    }
    throw new Error(message);
  }

  return res.json() as Promise<T>;
}

function buildFormattingRequests(
  mainSheetId: number,
  dataRowCount: number
) {
  const totalDataRows = Math.max(10, dataRowCount);
  const totalRowZeroIdx = 5 + totalDataRows; // 0-indexed row for TOTAL KESELURUHAN
  const panjarStartZeroIdx = totalRowZeroIdx + 2;

  return [
    {
      updateSheetProperties: {
        properties: {
          sheetId: mainSheetId,
          gridProperties: { frozenRowCount: 5 },
        },
        fields: 'gridProperties.frozenRowCount',
      },
    },
    // Title row bold & larger font
    {
      repeatCell: {
        range: {
          sheetId: mainSheetId,
          startRowIndex: 0,
          endRowIndex: 1,
          startColumnIndex: 0,
          endColumnIndex: 20,
        },
        cell: {
          userEnteredFormat: {
            textFormat: { bold: true, fontSize: 13 },
          },
        },
        fields: 'userEnteredFormat.textFormat',
      },
    },
    // Header row (row 5 -> index 4)
    {
      repeatCell: {
        range: {
          sheetId: mainSheetId,
          startRowIndex: 4,
          endRowIndex: 5,
          startColumnIndex: 0,
          endColumnIndex: 20,
        },
        cell: {
          userEnteredFormat: {
            backgroundColor: { red: 0.078, green: 0.282, blue: 0.271 },
            textFormat: {
              bold: true,
              foregroundColor: { red: 1, green: 1, blue: 1 },
            },
            horizontalAlignment: 'CENTER',
            verticalAlignment: 'MIDDLE',
            wrapStrategy: 'WRAP',
          },
        },
        fields:
          'userEnteredFormat(backgroundColor,textFormat,horizontalAlignment,verticalAlignment,wrapStrategy)',
      },
    },
    // Number format #,##0 for columns O-S (index 14..18)
    {
      repeatCell: {
        range: {
          sheetId: mainSheetId,
          startRowIndex: 5,
          endRowIndex: panjarStartZeroIdx + 4,
          startColumnIndex: 14,
          endColumnIndex: 19,
        },
        cell: {
          userEnteredFormat: {
            numberFormat: { type: 'NUMBER', pattern: '#,##0' },
            horizontalAlignment: 'RIGHT',
          },
        },
        fields: 'userEnteredFormat(numberFormat,horizontalAlignment)',
      },
    },
    // TOTAL KESELURUHAN row bold + soft tint
    {
      repeatCell: {
        range: {
          sheetId: mainSheetId,
          startRowIndex: totalRowZeroIdx,
          endRowIndex: totalRowZeroIdx + 1,
          startColumnIndex: 0,
          endColumnIndex: 20,
        },
        cell: {
          userEnteredFormat: {
            backgroundColor: { red: 0.945, green: 0.961, blue: 0.976 },
            textFormat: { bold: true },
          },
        },
        fields: 'userEnteredFormat(backgroundColor,textFormat)',
      },
    },
    // Table borders
    {
      updateBorders: {
        range: {
          sheetId: mainSheetId,
          startRowIndex: 4,
          endRowIndex: totalRowZeroIdx + 1,
          startColumnIndex: 0,
          endColumnIndex: 20,
        },
        top: { style: 'SOLID', color: { red: 0.79, green: 0.83, blue: 0.88 } },
        bottom: { style: 'SOLID', color: { red: 0.79, green: 0.83, blue: 0.88 } },
        left: { style: 'SOLID', color: { red: 0.79, green: 0.83, blue: 0.88 } },
        right: { style: 'SOLID', color: { red: 0.79, green: 0.83, blue: 0.88 } },
        innerHorizontal: { style: 'SOLID', color: { red: 0.88, green: 0.91, blue: 0.94 } },
        innerVertical: { style: 'SOLID', color: { red: 0.88, green: 0.91, blue: 0.94 } },
      },
    },
    // Auto resize columns
    {
      autoResizeDimensions: {
        dimensions: {
          sheetId: mainSheetId,
          dimension: 'COLUMNS',
          startIndex: 0,
          endIndex: 20,
        },
      },
    },
  ];
}

function buildTranslokFormattingRequests(
  translokSheetId: number,
  dataRowCount: number
) {
  const totalDataRows = Math.max(10, dataRowCount);
  const totalRowZeroIdx = 6 + totalDataRows; // 0-indexed row for TOTAL KESELURUHAN AKUN 524113
  const summaryStartZeroIdx = totalRowZeroIdx + 2;

  return [
    {
      updateSheetProperties: {
        properties: {
          sheetId: translokSheetId,
          gridProperties: { frozenRowCount: 6 },
        },
        fields: 'gridProperties.frozenRowCount',
      },
    },
    {
      repeatCell: {
        range: {
          sheetId: translokSheetId,
          startRowIndex: 0,
          endRowIndex: 1,
          startColumnIndex: 0,
          endColumnIndex: 16,
        },
        cell: {
          userEnteredFormat: {
            textFormat: { bold: true, fontSize: 13 },
          },
        },
        fields: 'userEnteredFormat.textFormat',
      },
    },
    {
      repeatCell: {
        range: {
          sheetId: translokSheetId,
          startRowIndex: 5,
          endRowIndex: 6,
          startColumnIndex: 0,
          endColumnIndex: 16,
        },
        cell: {
          userEnteredFormat: {
            backgroundColor: { red: 0.078, green: 0.282, blue: 0.271 },
            textFormat: {
              bold: true,
              foregroundColor: { red: 1, green: 1, blue: 1 },
            },
            horizontalAlignment: 'CENTER',
            verticalAlignment: 'MIDDLE',
            wrapStrategy: 'WRAP',
          },
        },
        fields:
          'userEnteredFormat(backgroundColor,textFormat,horizontalAlignment,verticalAlignment,wrapStrategy)',
      },
    },
    {
      repeatCell: {
        range: {
          sheetId: translokSheetId,
          startRowIndex: 6,
          endRowIndex: summaryStartZeroIdx + 3,
          startColumnIndex: 13,
          endColumnIndex: 15,
        },
        cell: {
          userEnteredFormat: {
            numberFormat: { type: 'NUMBER', pattern: '#,##0' },
            horizontalAlignment: 'RIGHT',
          },
        },
        fields: 'userEnteredFormat(numberFormat,horizontalAlignment)',
      },
    },
    {
      repeatCell: {
        range: {
          sheetId: translokSheetId,
          startRowIndex: totalRowZeroIdx,
          endRowIndex: totalRowZeroIdx + 1,
          startColumnIndex: 0,
          endColumnIndex: 16,
        },
        cell: {
          userEnteredFormat: {
            backgroundColor: { red: 0.945, green: 0.961, blue: 0.976 },
            textFormat: { bold: true },
          },
        },
        fields: 'userEnteredFormat(backgroundColor,textFormat)',
      },
    },
    {
      updateBorders: {
        range: {
          sheetId: translokSheetId,
          startRowIndex: 5,
          endRowIndex: totalRowZeroIdx + 1,
          startColumnIndex: 0,
          endColumnIndex: 16,
        },
        top: { style: 'SOLID', color: { red: 0.79, green: 0.83, blue: 0.88 } },
        bottom: { style: 'SOLID', color: { red: 0.79, green: 0.83, blue: 0.88 } },
        left: { style: 'SOLID', color: { red: 0.79, green: 0.83, blue: 0.88 } },
        right: { style: 'SOLID', color: { red: 0.79, green: 0.83, blue: 0.88 } },
        innerHorizontal: { style: 'SOLID', color: { red: 0.88, green: 0.91, blue: 0.94 } },
        innerVertical: { style: 'SOLID', color: { red: 0.88, green: 0.91, blue: 0.94 } },
      },
    },
    {
      autoResizeDimensions: {
        dimensions: {
          sheetId: translokSheetId,
          dimension: 'COLUMNS',
          startIndex: 0,
          endIndex: 16,
        },
      },
    },
  ];
}

export async function createPerjadinSpreadsheet(
  accessToken: string,
  title: string,
  entries: PerjadinEntry[],
  meta: RekapitulasiMeta
): Promise<SpreadsheetConnection> {
  const created = await sheetsFetch<SheetMetadataResponse>(
    'https://sheets.googleapis.com/v4/spreadsheets',
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        properties: { title },
        sheets: [
          { properties: { title: MAIN_SHEET_TITLE, index: 0 } },
          { properties: { title: TRANSLOK_SHEET_TITLE, index: 1 } },
          { properties: { title: DETAIL_SHEET_TITLE, index: 2 } },
        ],
      }),
    }
  );

  const mainSheetId =
    created.sheets?.find((s) => s.properties?.title === MAIN_SHEET_TITLE)
      ?.properties?.sheetId ?? 0;
  const translokSheetId =
    created.sheets?.find((s) => s.properties?.title === TRANSLOK_SHEET_TITLE)
      ?.properties?.sheetId ?? 1;

  const translokEntries = entries.filter(isTranslok524113);
  const templateMatrix = buildTemplateMatrix(entries, meta, {
    useFormulas: true,
    minRows: 10,
  });
  const translokMatrix = buildTranslok524113Matrix(translokEntries, meta, {
    useFormulas: true,
    minRows: 10,
  });
  const detailMatrix = buildDetailSheetMatrix(entries);

  await sheetsFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${created.spreadsheetId}/values:batchUpdate`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        valueInputOption: 'USER_ENTERED',
        data: [
          {
            range: `'${MAIN_SHEET_TITLE}'!A1`,
            values: templateMatrix,
          },
          {
            range: `'${TRANSLOK_SHEET_TITLE}'!A1`,
            values: translokMatrix,
          },
          {
            range: `'${DETAIL_SHEET_TITLE}'!A1`,
            values: detailMatrix,
          },
        ],
      }),
    }
  );

  await sheetsFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${created.spreadsheetId}:batchUpdate`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        requests: [
          ...buildFormattingRequests(mainSheetId, entries.length),
          ...buildTranslokFormattingRequests(
            translokSheetId,
            translokEntries.length
          ),
        ],
      }),
    }
  );

  return {
    spreadsheetId: created.spreadsheetId,
    title: created.properties?.title || title,
    url:
      created.spreadsheetUrl ||
      `https://docs.google.com/spreadsheets/d/${created.spreadsheetId}/edit`,
    lastSyncedAt: new Date().toISOString(),
  };
}

export async function fetchSpreadsheetInfo(
  accessToken: string,
  spreadsheetId: string
): Promise<SheetMetadataResponse> {
  return sheetsFetch<SheetMetadataResponse>(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}?fields=spreadsheetId,spreadsheetUrl,properties.title,sheets.properties`,
    accessToken
  );
}

export async function syncToSpreadsheet(
  accessToken: string,
  spreadsheetId: string,
  entries: PerjadinEntry[],
  meta: RekapitulasiMeta
): Promise<SpreadsheetConnection> {
  const info = await fetchSpreadsheetInfo(accessToken, spreadsheetId);
  const sheets = info.sheets || [];

  const mainSheet =
    sheets.find((s) => s.properties?.title === MAIN_SHEET_TITLE) || sheets[0];
  const mainTitle = mainSheet?.properties?.title || MAIN_SHEET_TITLE;
  const mainSheetId = mainSheet?.properties?.sheetId ?? 0;

  const hasTranslokTab = sheets.some(
    (s) => s.properties?.title === TRANSLOK_SHEET_TITLE
  );
  const hasDetailTab = sheets.some(
    (s) => s.properties?.title === DETAIL_SHEET_TITLE
  );

  let translokSheetId =
    sheets.find((s) => s.properties?.title === TRANSLOK_SHEET_TITLE)
      ?.properties?.sheetId ?? null;

  const addRequests: Array<{ addSheet: { properties: { title: string } } }> = [];
  if (!hasTranslokTab) {
    addRequests.push({ addSheet: { properties: { title: TRANSLOK_SHEET_TITLE } } });
  }
  if (!hasDetailTab) {
    addRequests.push({ addSheet: { properties: { title: DETAIL_SHEET_TITLE } } });
  }

  if (addRequests.length > 0) {
    const addRes = await sheetsFetch<{
      replies?: Array<{ addSheet?: { properties?: { sheetId: number; title: string } } }>;
    }>(
      `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}:batchUpdate`,
      accessToken,
      {
        method: 'POST',
        body: JSON.stringify({ requests: addRequests }),
      }
    );
    const createdTranslok = addRes.replies?.find(
      (r) => r.addSheet?.properties?.title === TRANSLOK_SHEET_TITLE
    );
    if (createdTranslok?.addSheet?.properties?.sheetId !== undefined) {
      translokSheetId = createdTranslok.addSheet.properties.sheetId;
    }
  }

  // Clear existing ranges first so deleted rows don't remain stale
  await sheetsFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values:batchClear`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        ranges: [
          `'${mainTitle}'!A1:T200`,
          `'${TRANSLOK_SHEET_TITLE}'!A1:P200`,
          `'${DETAIL_SHEET_TITLE}'!A1:AP500`,
        ],
      }),
    }
  );

  const translokEntries = entries.filter(isTranslok524113);
  const templateMatrix = buildTemplateMatrix(entries, meta, {
    useFormulas: true,
    minRows: 10,
  });
  const translokMatrix = buildTranslok524113Matrix(translokEntries, meta, {
    useFormulas: true,
    minRows: 10,
  });
  const detailMatrix = buildDetailSheetMatrix(entries);

  await sheetsFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values:batchUpdate`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        valueInputOption: 'USER_ENTERED',
        data: [
          { range: `'${mainTitle}'!A1`, values: templateMatrix },
          { range: `'${TRANSLOK_SHEET_TITLE}'!A1`, values: translokMatrix },
          { range: `'${DETAIL_SHEET_TITLE}'!A1`, values: detailMatrix },
        ],
      }),
    }
  );

  const fmtRequests: unknown[] = [
    ...buildFormattingRequests(mainSheetId, entries.length),
  ];
  if (translokSheetId !== null) {
    fmtRequests.push(
      ...buildTranslokFormattingRequests(translokSheetId, translokEntries.length)
    );
  }

  await sheetsFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}:batchUpdate`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        requests: fmtRequests,
      }),
    }
  );

  return {
    spreadsheetId: info.spreadsheetId,
    title: info.properties?.title || 'Spreadsheet Rekapitulasi Perjadin',
    url:
      info.spreadsheetUrl ||
      `https://docs.google.com/spreadsheets/d/${info.spreadsheetId}/edit`,
    lastSyncedAt: new Date().toISOString(),
  };
}

export async function loadFromSpreadsheet(
  accessToken: string,
  spreadsheetId: string
): Promise<{
  connection: SpreadsheetConnection;
  entries: PerjadinEntry[];
  metaPartial: Partial<RekapitulasiMeta>;
}> {
  const info = await fetchSpreadsheetInfo(accessToken, spreadsheetId);
  const sheets = info.sheets || [];
  const mainSheet =
    sheets.find((s) => s.properties?.title === MAIN_SHEET_TITLE) || sheets[0];
  const mainTitle = mainSheet?.properties?.title || MAIN_SHEET_TITLE;
  const hasDetailTab = sheets.some(
    (s) => s.properties?.title === DETAIL_SHEET_TITLE
  );

  const ranges = [`'${mainTitle}'!A1:T200`];
  if (hasDetailTab) {
    ranges.push(`'${DETAIL_SHEET_TITLE}'!A1:AP500`);
  }

  const query = ranges
    .map((r) => `ranges=${encodeURIComponent(r)}`)
    .join('&');

  const batchData = await sheetsFetch<{
    valueRanges?: Array<{ values?: unknown[][] }>;
  }>(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values:batchGet?${query}`,
    accessToken
  );

  const mainRows = batchData.valueRanges?.[0]?.values || [];
  const detailRows = hasDetailTab ? batchData.valueRanges?.[1]?.values || [] : [];

  const { entries: fallbackEntries, metaPartial } =
    parseTemplateSheetMatrix(mainRows);
  const detailEntries = parseDetailSheetMatrix(detailRows);

  return {
    connection: {
      spreadsheetId: info.spreadsheetId,
      title: info.properties?.title || 'Spreadsheet Rekapitulasi Perjadin',
      url:
        info.spreadsheetUrl ||
        `https://docs.google.com/spreadsheets/d/${info.spreadsheetId}/edit`,
      lastSyncedAt: new Date().toISOString(),
    },
    entries: detailEntries.length > 0 ? detailEntries : fallbackEntries,
    metaPartial,
  };
}
