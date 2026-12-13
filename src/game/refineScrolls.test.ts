import { describe, expect, it } from 'vitest';
import { resolveRefineScrollRule, resolveScrollAttempt, YAGONG_CHANCES, YONGSIN_CHANCES } from './refineScrolls';

const base = { refineLevel: 5, hasDowngradeTarget: true, baseSuccessChance: 42 };

describe('TMP4 DoRefineWithScroll', () => {
  it('uses the base recipe chance for Blessing and Chinese Magic Iron', () => {
    expect(resolveRefineScrollRule('chukbok', base)).toMatchObject({ successChance: 42, failure: 'downgrade', valid: true });
    expect(resolveRefineScrollRule('hyuniron-china', base)).toMatchObject({ successChance: 42, failure: 'destroy', valid: true });
  });

  it('uses exact level-indexed Yongsin and Yagong probability tables', () => {
    expect(YONGSIN_CHANCES).toEqual([100, 75, 65, 55, 45, 40, 35, 25, 20]);
    expect(YAGONG_CHANCES).toEqual([100, 100, 90, 80, 70, 60, 50, 30, 20]);
    expect(resolveRefineScrollRule('yongsin', base).successChance).toBe(40);
    expect(resolveRefineScrollRule('yagong', base).successChance).toBe(60);
  });

  it('makes Musin guaranteed only below +4', () => {
    expect(resolveRefineScrollRule('musin', { ...base, refineLevel: 3 })).toMatchObject({ successChance: 100, valid: true, failure: 'preserve' });
    expect(resolveRefineScrollRule('musin', { ...base, refineLevel: 4 }).valid).toBe(false);
  });

  it('requires matching Memo level and guarantees success', () => {
    expect(resolveRefineScrollRule('memo', { ...base, refineLevel: 6, memoRequiredLevel: 6 })).toMatchObject({ successChance: 100, valid: true });
    expect(resolveRefineScrollRule('memo', { ...base, memoRequiredLevel: 4 }).valid).toBe(false);
  });

  it('requires a +4 Metin for Blue Dragon scroll and uses 80%', () => {
    expect(resolveRefineScrollRule('blue-dragon', { ...base, refineLevel: 4, targetKind: 'metin' })).toMatchObject({ successChance: 80, valid: true, failure: 'preserve' });
    expect(resolveRefineScrollRule('blue-dragon', { ...base, refineLevel: 4, targetKind: 'item' }).valid).toBe(false);
  });

  it('downgrades on ordinary scroll failure only when a downgrade VNUM exists', () => {
    expect(resolveRefineScrollRule('yagong', { ...base, hasDowngradeTarget: false }).failure).toBe('preserve');
  });

  it('validates rolls and preserves source failure behavior', () => {
    const rule = resolveRefineScrollRule('hyuniron-china', base);
    expect(resolveScrollAttempt(rule, 42)).toMatchObject({ ok: true, success: true });
    expect(resolveScrollAttempt(rule, 43)).toMatchObject({ ok: true, success: false, failure: 'destroy' });
    expect(resolveScrollAttempt(rule, 0).ok).toBe(false);
  });

  it('rejects invalid refinement levels and chances', () => {
    expect(resolveRefineScrollRule('yongsin', { ...base, refineLevel: 9 }).valid).toBe(false);
    expect(resolveRefineScrollRule('chukbok', { ...base, baseSuccessChance: 101 }).valid).toBe(false);
  });
});
