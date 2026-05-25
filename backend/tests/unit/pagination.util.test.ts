import { paginationParams } from '../../src/shared/utils/pagination.util';

describe('pagination.util', () => {
  it('returns sane defaults when values are missing', () => {
    expect(paginationParams({})).toEqual({ limit: 20, offset: 0 });
  });

  it('caps the limit at 100', () => {
    expect(paginationParams({ limit: '500', offset: '10' })).toEqual({
      limit: 100,
      offset: 10,
    });
  });
});
