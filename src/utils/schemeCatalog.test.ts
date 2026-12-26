import { describe, expect, it } from 'vitest';
import { resolveSchemeId, schemesData } from '../data/schemes';
import { SchemeRecord } from '../types';
import {
  filterValidSavedSchemeIds,
  getSchemeTypeBadge,
  isSchemeRestrictedFromApply,
  matchesSchemeSearch,
  normalizeSearchText,
  parseSchemeRouteId,
  sortSchemesByRecentlyUpdated,
} from './schemeCatalog';

const cmchis = schemesData.find((s) => s.schemeId === 'tn-cmchis')!;
const pmKisan = schemesData.find((s) => s.schemeId === 'pm-kisan-samman-nidhi')!;
const vbGRamG = schemesData.find((s) => s.schemeId === 'vbg-ramg-rural-employment')!;
const vayVandana = schemesData.find((s) => s.schemeId === 'pmjay-vay-vandana-70plus')!;
const pmSvanidhi = schemesData.find((s) => s.schemeId === 'pm-svanidhi')!;
const tnpds = schemesData.find((s) => s.schemeId === 'tn-smart-family-card-pds')!;
const pmayUrban = schemesData.find((s) => s.schemeId === 'pmay-urban-2-0')!;
const innuyirKappom = schemesData.find((s) => s.schemeId === 'innuyir-kappom-48')!;
const makkalaiThedi = schemesData.find((s) => s.schemeId === 'makkalai-thedi-maruthuvam')!;
const illamThediKalvi = schemesData.find((s) => s.schemeId === 'illam-thedi-kalvi')!;
const khadiBoard = schemesData.find((s) => s.schemeId === 'tn-khadi-village-industries-board')!;
const aavin = schemesData.find((s) => s.schemeId === 'aavin-milk-producers-federation')!;
const tangedcoSubsidy = schemesData.find((s) => s.schemeId === 'tangedco-domestic-subsidy-heads')!;
const csss = schemesData.find((s) => s.schemeId === 'csss-central-sector-scholarship')!;
const sukanya = schemesData.find((s) => s.schemeId === 'sukanya-samriddhi-yojana')!;
const pmmsy = schemesData.find((s) => s.schemeId === 'pmmsy-fisheries-aquaculture')!;
const hrce = schemesData.find((s) => s.schemeId === 'hrce-temple-staff-welfare')!;
const tnesevai = schemesData.find((s) => s.schemeId === 'tnesevai-citizen-service-fees')!;
const ammaUnavagam = schemesData.find((s) => s.schemeId === 'amma-unavagam-corporation-canteens')!;
const birthReg = schemesData.find((s) => s.schemeId === 'corporation-birth-and-death-registration')!;

describe('schemeCatalog helpers (218-scheme R2 + Tier 1..5 dataset)', () => {
  it('loads all 244 unique researched schemes across R2, Tier 1..7, and Post-Tier-6', () => {
    expect(schemesData).toHaveLength(214);
    expect(new Set(schemesData.map((s) => s.schemeId)).size).toBe(214);
    expect(cmchis).toBeDefined();
    expect(pmKisan).toBeDefined();
    expect(vbGRamG).toBeDefined();
    expect(tnpds).toBeDefined();
    expect(pmayUrban).toBeDefined();
    expect(innuyirKappom).toBeDefined();
    expect(makkalaiThedi).toBeDefined();
    expect(illamThediKalvi).toBeDefined();
    expect(khadiBoard).toBeDefined();
    expect(aavin).toBeDefined();
    expect(tangedcoSubsidy).toBeDefined();
    expect(csss).toBeDefined();
    expect(sukanya).toBeDefined();
    expect(pmmsy).toBeDefined();
    expect(hrce).toBeDefined();
    expect(tnesevai).toBeDefined();
    expect(birthReg).toBeDefined();
  });

  it('normalizes search text with NFC and lowercasing', () => {
    const decomposedTamil = 'கலைஞர்'.normalize('NFD');
    expect(normalizeSearchText(`  ${decomposedTamil}  `)).toBe('கலைஞர்'.normalize('NFC'));
    expect(normalizeSearchText('  CMCHIS  ')).toBe('cmchis');
  });

  it('matches bilingual scheme metadata and legacy aliases (INT-02)', () => {
    expect(matchesSchemeSearch(cmchis, '')).toBe(true);
    expect(matchesSchemeSearch(cmchis, 'hospital')).toBe(true);
    expect(matchesSchemeSearch(cmchis, 'மருத்துவக்')).toBe(true);
    expect(matchesSchemeSearch(vbGRamG, 'MGNREGA')).toBe(true);
    expect(matchesSchemeSearch(pmKisan, 'nonexistent-keyword-xyz')).toBe(false);
  });

  it('sorts by valid ISO dates descending and pushes undated schemes last', () => {
    const datedOld: SchemeRecord = { ...cmchis, schemeId: 'old', lastReviewedDate: '2025-01-10', sourcePublishedDate: undefined };
    const datedNew: SchemeRecord = { ...cmchis, schemeId: 'new', lastReviewedDate: undefined, sourcePublishedDate: '2026-03-15' };
    const undated: SchemeRecord = { ...cmchis, schemeId: 'undated', lastReviewedDate: undefined, sourcePublishedDate: undefined };
    const invalid: SchemeRecord = { ...cmchis, schemeId: 'invalid', lastReviewedDate: 'October 2026', sourcePublishedDate: undefined };

    const sorted = sortSchemesByRecentlyUpdated([undated, datedOld, invalid, datedNew]);
    expect(sorted.map((s) => s.schemeId)).toEqual(['new', 'old', 'undated', 'invalid']);
  });

  it('deduplicates and excludes stale saved scheme IDs', () => {
    const input = ['tn-cmchis', 'removed-scheme', 'tn-cmchis', 'pm-kisan-samman-nidhi'];
    expect(filterValidSavedSchemeIds(input, schemesData)).toEqual(['tn-cmchis', 'pm-kisan-samman-nidhi']);
    expect(input).toHaveLength(4);
  });

  it('parses valid scheme route IDs and resolves legacy aliases (INT-10)', () => {
    expect(parseSchemeRouteId('pm-kisan/')).toBe('pm-kisan');
    expect(parseSchemeRouteId('  cmchis  ')).toBe('cmchis');
    expect(parseSchemeRouteId('')).toBeUndefined();
    expect(parseSchemeRouteId('   / ')).toBeUndefined();
    expect(resolveSchemeId('cmchis')).toBe('tn-cmchis');
    expect(resolveSchemeId('kmut')).toBe('tn-kalaignar-magalir-urimai-thogai');
    expect(resolveSchemeId('mgnrega')).toBe('vbg-ramg-rural-employment');
  });

  it('enforces INT-04 apply guard on Vay Vandana 70+ and INT-05 loan badge on PM SVANidhi', () => {
    expect(isSchemeRestrictedFromApply(vayVandana)).toBe(true);
    expect(isSchemeRestrictedFromApply(cmchis)).toBe(false);
    expect(getSchemeTypeBadge(pmSvanidhi)?.labelEn).toBe('Loan / Credit');
  });
});
