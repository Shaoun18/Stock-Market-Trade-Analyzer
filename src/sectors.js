// DSE symbol -> sector (names match the Portfolio Statement's sector labels)
const L = (sector, list) => Object.fromEntries(list.split(' ').map((s) => [s, sector]));

export const SECTOR_MAP = {
  ...L('BANK', 'BRACBANK CITYBANK DUTCHBANGL EBL PUBALIBANK ISLAMIBANK SOUTHEASTB UCB PRIMEBANK DHAKABANK MTB MERCANBANK ONEBANKLTD NCCBANK SIBL SOCIALIBANK TRUSTBANK UNIONBANK UTTARABANK ABBANK ALARABANK BANKASIA EXIMBANK FIRSTSBANK JAMUNABANK NRBBANK NRBCBANK PREMIERBANK RUPALIBANK STANDBANKL SBACBANK SHAHJABANK ICBIBANK'),
  ...L('PHARMACEUTICALS & CHEMICALS', 'SQURPHARMA BXPHARMA NAVANAPHAR BEACONPHAR RENATA ACMELAB ACI ADVENT ORIONPHARM IBNSINA KOHINOOR SILVAPHL LIBRAINFU MARICO PHARMAID RECKITTBEN SALVOCHEM WATACHEM'),
  ...L('TELECOMMUNICATION', 'GP ROBI BSCCL'),
  ...L('ENGINEERING', 'BSRMSTEEL BSRMLTD RSRMSTEEL WALTONHIL RUNNERAUTO ATLASBANG NAHEEACP AFTABAUTO ANWARGALV GPHISPAT MIRAKHTER SINGERBD SHARPIND'),
  ...L('FUEL & POWER', 'TITASGAS BPPL POWERGRID JAMUNAOIL MPETROLEUM SUMITPOWER DOREENPWR UPGDCL KPCL BARKAPOWER MJLBD PADMAOIL MEGHNAPET SPCL DESCO'),
  ...L('FOOD & ALLIED', 'BDTHAIFOOD BATBC OLYMPIC RDFOOD RAHIMAFOOD UNILEVERCL FUWANGFOOD ZEALBANGLA MEGCONMILK GEMINISEA'),
  ...L('INSURANCE', 'ASIAPACINS ASIAINS PRAGATIINS PIONEERINS PEOPLESINS RELIANCINS GREENDELT GLOBALINS EASTLAND PHOENIXINS DELTALIFE NITOLINS RUPALIINS SANDHANINS SONARBAINS STANDARINS UNITEDINS PROVATIINS CITYGENINS CONTININS DHAKAINS FAREASTLIF FEDERALINS KARNAPHULI MEGHNALIFE MERCINS NORTHRNINS PADMALIFE POPULARLIF PRIMELIFE PRAGATILIF PURABIGEN SUNLIFEINS TAKAFULINS ISLAMIINS'),
  ...L('MISCELLANEOUS', 'BSC'),
  ...L('CEMENT', 'LHB HEIDELBCEM CONFIDCEM MEGHNACEM PREMIERCEM CROWNCEMENT'),
  ...L('TEXTILE', 'ESQUIRENIT SQURTEXT SQUARETEXT DSHGARME MALEKSPIN'),
  ...L('FINANCIAL INSTITUTIONS', 'IDLC LANKABAFIN UNIONCAP ICB IPDC BAYLEASING DBH UNITEDFIN PHOENIXFIN MIDASFIN FAREASTFIN FASFIN PREMIERLEA PLFSL BDFINANCE ISLAMICFIN'),
  ...L('IT', 'BDCOM DAFODILCOM ISNLTD AAMRATECH INTECH'),
  ...L('CERAMIC', 'RAKCERAMIC SPCERAMICS STANCERAM SHINEPUKUR FUWANGCER')
};

export const OTHER_SECTOR = 'OTHER / UNCLASSIFIED';

/**
 * holdings: holdings from the Portfolio Statement; sectorRows: the statement's "Sector Wise Investment" rows.
 * Step 1: built-in dictionary. Step 2: shares missing from the dictionary are matched against the
 * statement's sector amounts (subset-sum on total cost) to infer their sector.
 */
export function buildSectorMap(holdings = [], sectorRows = []) {
  const map = {};
  const leftover = {};
  sectorRows.forEach((s) => {
    leftover[s.name] = s.amount;
  });
  let unmapped = [];

  for (const h of holdings) {
    const sym = h.instrument;
    const dict = SECTOR_MAP[sym] || (/MF\d*$/.test(sym) ? 'MUTUAL FUNDS' : null);
    if (dict) {
      map[sym] = dict;
      if (dict in leftover) leftover[dict] -= h.totalCostWithComm;
    } else {
      unmapped.push(h);
    }
  }

  if (unmapped.length > 0 && unmapped.length <= 16) {
    for (const [name, amt] of Object.entries(leftover)) {
      if (amt <= 0.1 || unmapped.length === 0) continue;
      const n = unmapped.length;
      for (let mask = 1; mask < 1 << n; mask++) {
        let sum = 0;
        for (let i = 0; i < n; i++) if (mask & (1 << i)) sum += unmapped[i].totalCostWithComm;
        if (Math.abs(sum - amt) <= 0.1) {
          const picked = unmapped.filter((_, i) => mask & (1 << i));
          picked.forEach((h) => (map[h.instrument] = name));
          unmapped = unmapped.filter((h) => !picked.includes(h));
          break;
        }
      }
    }
  }
  return map;
}
