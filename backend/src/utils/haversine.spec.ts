import { haversineMiles } from './haversine';

describe('haversineMiles', () => {
  it('same point = 0 miles', () => {
    expect(haversineMiles(51.5074, -0.1278, 51.5074, -0.1278)).toBe(0);
  });

  it('London ↔ Edinburgh ≈ 330 miles', () => {
    // London: 51.5074, -0.1278 | Edinburgh: 55.9533, -3.1883
    const dist = haversineMiles(51.5074, -0.1278, 55.9533, -3.1883);
    expect(dist).toBeGreaterThan(325);
    expect(dist).toBeLessThan(335);
  });

  it('London ↔ Manchester ≈ 163 miles', () => {
    // Manchester: 53.4808, -2.2426
    const dist = haversineMiles(51.5074, -0.1278, 53.4808, -2.2426);
    expect(dist).toBeGreaterThan(158);
    expect(dist).toBeLessThan(168);
  });

  it('London ↔ Bristol ≈ 106 miles', () => {
    // Bristol: 51.4545, -2.5879
    const dist = haversineMiles(51.5074, -0.1278, 51.4545, -2.5879);
    expect(dist).toBeGreaterThan(101);
    expect(dist).toBeLessThan(111);
  });

  it('symmetric — A→B = B→A', () => {
    const ab = haversineMiles(51.5074, -0.1278, 55.9533, -3.1883);
    const ba = haversineMiles(55.9533, -3.1883, 51.5074, -0.1278);
    expect(ab).toBeCloseTo(ba, 6);
  });

  it('returns number, not NaN', () => {
    const dist = haversineMiles(53.0, -1.0, 54.0, -2.0);
    expect(typeof dist).toBe('number');
    expect(isNaN(dist)).toBe(false);
  });
});
