import { InternalRouteHrefPipe } from './internal-route-href.pipe';

describe('InternalRouteHrefPipe', () => {
  const pipe = new InternalRouteHrefPipe();

  it('keeps the path and query in a shareable URL', () => {
    expect(pipe.transform('/spain/new?year=2026&tabId=3'))
      .toBe('/spain/new?year=2026&tabId=3');
  });

  it('normalizes a route without the leading slash', () => {
    expect(pipe.transform('rating')).toBe('/rating');
  });

  it('normalizes old application links and preserves external URLs and anchors', () => {
    expect(pipe.transform('https://www.sports.ru/')).toBe('https://www.sports.ru/');
    expect(pipe.transform('#/rating')).toBe('/rating');
    expect(pipe.transform('/#/rating')).toBe('/rating');
    expect(pipe.transform('#round')).toBe('#round');
  });

  it('keeps an absent href absent', () => {
    expect(pipe.transform(null)).toBeNull();
  });
});
