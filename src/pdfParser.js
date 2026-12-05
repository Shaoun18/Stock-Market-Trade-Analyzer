import * as pdfjsLib from 'pdfjs-dist';
import pdfWorker from 'pdfjs-dist/build/pdf.worker.mjs?url';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker;

const REQUIRED_TRADE_KEYWORDS = [
  'bo id',
  'client code',
  'investor code',
  'instrument',
  'trading code',
  'dse',
  'dhaka stock exchange',
  'cse',
  'chittagong stock exchange',
  'trade confirmation',
  'portfolio statement',
  'howla',
  'contract note',
  'brokerage',
  'securities',
  'salable',
  'buy',
  'sell'
];

const MONTHS = {
  jan: '01', feb: '02', mar: '03', apr: '04', may: '05', jun: '06',
  jul: '07', aug: '08', sep: '09', oct: '10', nov: '11', dec: '12'
};

function parseBrokerDate(text) {
  const mdy = text.match(/\b([A-Za-z]{3})\s+(\d{1,2}),\s*(\d{4})\b/);
  if (mdy) {
    const mm = MONTHS[mdy[1].toLowerCase()];
    if (mm) return `${mdy[3]}-${mm}-${mdy[2].padStart(2, '0')}`;
  }

  const dmy = text.match(/\b(\d{1,2})-([A-Za-z]{3})-(\d{4})\b/);
  if (dmy) {
    const mm = MONTHS[dmy[2].toLowerCase()];
    if (mm) return `${dmy[3]}-${mm}-${dmy[1].padStart(2, '0')}`;
  }

  const iso = text.match(/\b(\d{4}-\d{2}-\d{2})\b/);
  if (iso) return iso[1];

  return new Date().toISOString().split('T')[0];
}

function parseNum(str) {
  if (!str) return 0;
  const cleaned = String(str).replace(/,/g, '').trim();
  if (cleaned.startsWith('(') && cleaned.endsWith(')')) {
    return -Math.abs(parseFloat(cleaned.slice(1, -1)) || 0);
  }
  return parseFloat(cleaned) || 0;
}

async function computeBufferHash(arrayBuffer) {
  if (window.crypto && window.crypto.subtle) {
    const hashBuffer = await window.crypto.subtle.digest('SHA-256', arrayBuffer);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
  }
  return `len-${arrayBuffer.byteLength}`;
}

export async function parseAndValidateTradePdf(file) {
  if (!file || file.type !== 'application/pdf') {
    throw new Error('শুধুমাত্র PDF ফাইল আপলোড করা যাবে।');
  }

  const arrayBuffer = await file.arrayBuffer();
  const fileHash = await computeBufferHash(arrayBuffer);

  const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
  const pdf = await loadingTask.promise;

  let fullText = '';
  for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
    const page = await pdf.getPage(pageNum);
    const content = await page.getTextContent();
    const strings = content.items.map((item) => item.str);
    fullText += strings.join(' ') + '\n';
  }

  const normalizedText = fullText.toLowerCase();
  const matchedKeywords = REQUIRED_TRADE_KEYWORDS.filter((kw) =>
    normalizedText.includes(kw)
  );

  const hasMarketContext =
    matchedKeywords.includes('dse') ||
    matchedKeywords.includes('cse') ||
    matchedKeywords.includes('bo id') ||
    matchedKeywords.includes('client code') ||
    matchedKeywords.includes('trade confirmation') ||
    matchedKeywords.includes('portfolio statement') ||
    matchedKeywords.includes('brokerage');

  if (matchedKeywords.length < 3 || !hasMarketContext) {
    throw new Error(
      `Invalid PDF Rejected (${file.name})! এটি কোনো শেয়ার ট্রেডিং PDF নয়।`
    );
  }

  // Normalize split instrument symbols across PDF line breaks
  const cleanedText = fullText
    .replace(/\bDUTCHBANG\s+L\b/g, 'DUTCHBANGL')
    .replace(/\bSQURPHAR\s+MA\b/g, 'SQURPHARMA')
    .replace(/\bNAVANAPHA\s+R\b/g, 'NAVANAPHAR')
    .replace(/\bBDTHAIFOO\s+D\b/g, 'BDTHAIFOOD')
    .replace(/\bASIAPACIN\s+S\b/g, 'ASIAPACINS')
    .replace(/\s+/g, ' ');

  const isPortfolioStatement =
    normalizedText.includes('portfolio statement') ||
    normalizedText.includes('salable quantity');

  const clientMatch = cleanedText.match(/(?:Client Code|Investor Code)\s*:\s*([A-Z0-9]+)/i);
  const clientCode = clientMatch ? clientMatch[1] : 'UNKNOWN';

  if (isPortfolioStatement) {
    const asOnMatch = cleanedText.match(/Portfolio statement as on:\s*([0-9]{1,2}-[A-Za-z]{3}-[0-9]{4})/i);
    const statementDate = asOnMatch ? parseBrokerDate(asOnMatch[1]) : parseBrokerDate(cleanedText);

    const depositMatch =
      cleanedText.match(/Total Deposit\s*:\s*([\d,]+\.\d{2})/i) ||
      cleanedText.match(/Deposit\s*:\s*([\d,]+\.\d{2})/i);
    const totalDeposit = depositMatch ? parseNum(depositMatch[1]) : 0;

    const ledgerMatch = cleanedText.match(/Ledger Balance\s*\/?\s*\(?\s*Liabilities\s*\)?\s*:\s*(\(?[\d,]+\.\d{2}\)?)/i);
    const ledgerBalance = ledgerMatch ? parseNum(ledgerMatch[1]) : 0;

    const availableMatch = cleanedText.match(/Available Balance\s*\(?\s*Loan\s*\)?\s*:\s*(\(?[\d,]+\.\d{2}\)?)/i);
    const availableBalance = availableMatch ? parseNum(availableMatch[1]) : null;
    const purchasePowerMatch = cleanedText.match(/Purchase Power\s*:\s*(\(?[\d,]+\.\d{2}\)?)/i);
    const purchasePower = purchasePowerMatch ? parseNum(purchasePowerMatch[1]) : null;

    const realizedMatch = cleanedText.match(/Realized Gain\/\(Loss\)\s*:\s*(\(?[\d,]+\.\d{2}\)?)/i);
    const unrealizedMatch = cleanedText.match(/Unrealized Gain\/\(Loss\)\s*:\s*(\(?[\d,]+\.\d{2}\)?)/i);
    const netGainMatch = cleanedText.match(/Net Gain\/\(Loss\)\s*:\s*(\(?[\d,]+\.\d{2}\)?)/i);

    const statementRealized = realizedMatch ? parseNum(realizedMatch[1]) : null;
    const statementUnrealized = unrealizedMatch ? parseNum(unrealizedMatch[1]) : null;
    const statementNetGain = netGainMatch ? parseNum(netGainMatch[1]) : null;

    const holdings = [];
    const portfolioRowRegex = /\b([A-Z]{2,12})\*?\s+([ABZNG])\s+(\d+)\s+(\d+)\s+([\d,]+\.\d{2})\s+([\d,]+\.\d{2})\s+([\d,]+\.\d{2})\s+([\d,]+\.\d{2})\s+(\(?[\d,]+\.\d{2}\)?)/g;
    let m;
    while ((m = portfolioRowRegex.exec(cleanedText)) !== null) {
      const symbol = m[1];
      if (['TOTAL', 'PAGE', 'RATIO', 'VALUE'].includes(symbol)) continue;
      holdings.push({
        instrument: symbol,
        group: m[2],
        qty: parseInt(m[3], 10),
        salableQty: parseInt(m[4], 10),
        avgCostWithComm: parseNum(m[5]),
        totalCostWithComm: parseNum(m[6]),
        marketPrice: parseNum(m[7]),
        marketValue: parseNum(m[8]),
        unrealizedGainLoss: parseNum(m[9])
      });
    }

    // Use the statement's own "Total:" row (cost, market value, unrealized) as the authoritative totals to avoid paisa rounding mismatches
    const sumCost = holdings.reduce((a, h) => a + h.totalCostWithComm, 0);
    const sumMv = holdings.reduce((a, h) => a + h.marketValue, 0);
    let statementTotalCost = null;
    let statementTotalMarketValue = null;
    const totalRowRegex = /Total\s*:?\s*([\d,]+\.\d{2})\s+([\d,]+\.\d{2})\s+(\(?[\d,]+\.\d{2}\)?)/gi;
    let tm;
    while ((tm = totalRowRegex.exec(cleanedText)) !== null) {
      const c = parseNum(tm[1]);
      const mv = parseNum(tm[2]);
      if (holdings.length > 0 && Math.abs(c - sumCost) < 1 && Math.abs(mv - sumMv) < 1) {
        statementTotalCost = c;
        statementTotalMarketValue = mv;
      }
    }

    // Sector Wise Investment table
    const sectors = [];
    const secStart = cleanedText.search(/Sector Wise Investment/i);
    if (secStart >= 0) {
      const secEnd = cleanedText.indexOf('Total:', secStart);
      const secText = cleanedText.slice(secStart, secEnd > secStart ? secEnd : undefined);
      const secRegex = /([A-Z][A-Z &,.\-\/]*?[A-Z])\s+([\d,]+\.\d{2})\s+(\d+\.\d{2})/g;
      let sm;
      while ((sm = secRegex.exec(secText)) !== null) {
        sectors.push({ name: sm[1].trim(), amount: parseNum(sm[2]), pct: parseNum(sm[3]) });
      }
    }

    // Cash Dividend Receivable table
    const cashDividends = [];
    const divRegex = /\b([A-Z][A-Z0-9]{1,14})\s+(\d{1,2}-[A-Za-z]{3}-\d{4})\s+(\d{1,2}-[A-Za-z]{3}-\d{4})\s+(\d+)\s+([\d,]+\.\d{2})/g;
    let dm;
    while ((dm = divRegex.exec(cleanedText)) !== null) {
      cashDividends.push({
        symbol: dm[1],
        paymentDate: parseBrokerDate(dm[2]),
        recordDate: parseBrokerDate(dm[3]),
        holding: parseInt(dm[4], 10),
        amount: parseNum(dm[5])
      });
    }
    const cashDividendTotal = Number(cashDividends.reduce((a, d) => a + d.amount, 0).toFixed(2));

    const equityMatch = cleanedText.match(/(?<!Marginable )\bEquity\s*:\s*([\d,]+\.\d{2})/);
    const statementEquity = equityMatch ? parseNum(equityMatch[1]) : null;
    const netDepMatch = cleanedText.match(/Net Deposit\/Withdraw\s*:\s*(\(?[\d,]+\.\d{2}\)?)/i);
    const netDepositWithdraw = netDepMatch ? parseNum(netDepMatch[1]) : null;

    const docFingerprint = `${fileHash}|PORTFOLIO|${clientCode}|${statementDate}|${holdings.length}`;

    return {
      docType: 'PORTFOLIO_STATEMENT',
      docFingerprint,
      fileHash,
      fileName: file.name,
      detectedDate: statementDate,
      clientCode,
      totalDeposit,
      ledgerBalance,
      availableBalance,
      purchasePower,
      statementTotalCost,
      statementTotalMarketValue,
      sectors,
      cashDividends,
      cashDividendTotal,
      statementEquity,
      netDepositWithdraw,
      statementRealized,
      statementUnrealized,
      statementNetGain,
      holdings,
      trades: []
    };
  }

  const tradingDateMatch = cleanedText.match(/Trading Date\s*:\s*([A-Za-z]{3}\s+\d{1,2},\s*\d{4}|\d{4}-\d{2}-\d{2})/i);
  const tradeDate = tradingDateMatch ? parseBrokerDate(tradingDateMatch[1]) : parseBrokerDate(cleanedText);

  const openMatch = cleanedText.match(/Opening Balance\(Tk\.\)\s*:\s*([\d,]+\.\d{2})/i);
  const closeMatch = cleanedText.match(/Closing Balance\(Tk\.\)\s*:\s*([\d,]+\.\d{2})/i);
  const openingBalance = openMatch ? parseNum(openMatch[1]) : null;
  const closingBalance = closeMatch ? parseNum(closeMatch[1]) : null;

  // One flexible row pattern. It tolerates:
  //  - any market / exchange / category columns (all optional),
  //  - instrument names wrapped onto two lines (e.g. "JAMUNABAN K"), which are re-joined,
  //  - symbols that contain digits, dots, dashes or ampersands.
  const tradeRowRegex =
    /\b(BUY|SELL)\s+(?:[A-Z]{3}\s+)?(?:([A-Z])\s+)?([A-Z][A-Z0-9&._-]*(?:\s[A-Z]{1,5})?)\s+(\d[\d,]*)\s+([\d,]+\.\d{2})\s+([\d,]+\.\d{2})\s+([\d,]+\.\d{2})\s+([\d,]+\.\d{2})\s+([\d,]+\.\d{2})/g;

  const rawRows = [];
  let match;
  while ((match = tradeRowRegex.exec(cleanedText)) !== null) {
    rawRows.push({
      type: match[1],
      group: match[2] || 'A',
      symbol: match[3].replace(/\s+/g, ''),
      qty: parseInt(match[4].replace(/,/g, ''), 10),
      avgRate: parseNum(match[5]),
      grossAmount: parseNum(match[6]),
      parsedComm: parseNum(match[7]),
      netTotal: parseNum(match[9])
    });
  }

  // Commission rate used by this brokerage on this note = printed commission / amount.
  // It is only used to fill in a row whose commission column is missing or zero.
  const priced = rawRows.filter((r) => r.parsedComm > 0 && r.grossAmount > 0);
  const docRate =
    priced.length > 0
      ? priced.reduce((a, r) => a + r.parsedComm, 0) / priced.reduce((a, r) => a + r.grossAmount, 0)
      : 0.004;

  const extractedTrades = [];
  for (const r of rawRows) {
    const commission = r.parsedComm > 0 ? r.parsedComm : Number((r.grossAmount * docRate).toFixed(2));
    if (r.qty > 0 && r.avgRate > 0) {
      extractedTrades.push({
        id: `tr-${tradeDate}-${r.symbol}-${r.type}-${r.qty}-${r.avgRate}`,
        date: tradeDate,
        type: r.type,
        instrument: r.symbol,
        group: r.group,
        qty: r.qty,
        buyPrice: r.type === 'BUY' ? r.avgRate : 0,
        sellPrice: r.type === 'SELL' ? r.avgRate : 0,
        grossAmount: r.grossAmount,
        commission,
        netTotal: r.netTotal,
        sourcePdf: file.name
      });
    }
  }

  if (extractedTrades.length === 0) {
    throw new Error(
      `PDF (${file.name}) থেকে কোনো বৈধ BUY/SELL ট্রেড সারি পাওয়া যায়নি।`
    );
  }

  const tradeSig = extractedTrades.map((t) => `${t.instrument}:${t.type}:${t.qty}@${t.buyPrice || t.sellPrice}`).join(',');
  const docFingerprint = `${fileHash}|TRADE|${clientCode}|${tradeDate}|${tradeSig}`;

  return {
    docType: 'TRADE_CONFIRMATION',
    docFingerprint,
    fileHash,
    fileName: file.name,
    detectedDate: tradeDate,
    clientCode,
    openingBalance,
    closingBalance,
    trades: extractedTrades
  };
}
