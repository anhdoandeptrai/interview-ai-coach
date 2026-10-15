import { isNormalizedFacialExpressionDistribution } from './practice.service';

describe('isNormalizedFacialExpressionDistribution', () => {
  const uniform = {
    angry: 1 / 7,
    disgust: 1 / 7,
    fear: 1 / 7,
    happy: 1 / 7,
    sad: 1 / 7,
    surprise: 1 / 7,
    neutral: 1 / 7,
  };

  it('accepts a normalized seven-class summary', () => {
    expect(isNormalizedFacialExpressionDistribution(uniform)).toBe(true);
  });

  it('rejects missing, out-of-range, and non-normalized values', () => {
    expect(isNormalizedFacialExpressionDistribution({ ...uniform, neutral: 0.1 })).toBe(false);
    expect(isNormalizedFacialExpressionDistribution({ ...uniform, neutral: 1.2 })).toBe(false);
    const missingClass: Partial<typeof uniform> = { ...uniform };
    delete missingClass.fear;
    expect(isNormalizedFacialExpressionDistribution(missingClass as typeof uniform)).toBe(false);
  });
});
