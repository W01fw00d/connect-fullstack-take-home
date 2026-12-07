import { describe, expect, it } from 'vitest';
import { getPageControls } from './PageNavigationUtils';

describe('getPageControls', () => {
  it('lists every page when there are at most seven pages', () => {
    expect(getPageControls(3, 7)).toEqual([0, 1, 2, 3, 4, 5, 6]);
  });

  it('returns no page controls when there are no pages', () => {
    expect(getPageControls(0, 0)).toEqual([]);
  });

  it('shows nearby pages and ellipses for a large page range', () => {
    expect(getPageControls(14, 30)).toEqual([0, null, 13, 14, 15, null, 29]);
  });

  it('shows leading pages without an unnecessary leading ellipsis', () => {
    expect(getPageControls(1, 9)).toEqual([0, 1, 2, null, 8]);
  });
});
