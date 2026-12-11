import { HTTP_INTERCEPTORS, HttpClient } from '@angular/common/http';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { SeasonDataCacheInterceptor } from './season-data-cache.interceptor';
import { TournamentDataVersionService } from '../service/tournament-data-version.service';

describe(SeasonDataCacheInterceptor.name, () => {
  let client: HttpClient;
  let backend: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [{ provide: HTTP_INTERCEPTORS, useClass: SeasonDataCacheInterceptor, multi: true }],
    });
    client = TestBed.inject(HttpClient);
    backend = TestBed.inject(HttpTestingController);
  });

  afterEach(() => backend.verify());

  it('keys requests by individual file contents in a published manifest', async () => {
    const url = '/assets/data/seasons/2026-27/spain.json';
    const archive = '/assets/data/history/spain-2025-26/view.json';
    const ready = TestBed.inject(TournamentDataVersionService).start();
    backend.expectOne(request => request.url === '/tournament-data-version.json').flush({
      version: 'a'.repeat(64),
      files: { [url]: 'b'.repeat(64), [archive]: 'c'.repeat(64) },
    });
    await ready;
    for (const [file, hash] of [[url, 'b'], [archive, 'c']]) {
      client.get(file, { params: { lang: 'ru' } }).subscribe();
      const request = backend.expectOne(candidate => candidate.url === file);
      expect(request.request.params.get('v')).toBe(hash.repeat(64));
      expect(request.request.params.get('lang')).toBe('ru');
      request.flush({});
    }
  });

  it('uses a per-visit fallback for season files and the catalog without a manifest', () => {
    const clock = spyOn(Date, 'now').and.returnValue(123);
    const first = '/assets/data/seasons/2026-27/spain.json';
    const second = '/assets/data/tournaments.json';

    client.get(first).subscribe();
    const firstRequest = backend.expectOne(request => request.url === first);
    expect(firstRequest.request.urlWithParams).toBe(first + '?v=123');
    firstRequest.flush({});

    clock.and.returnValue(456);
    client.get(second).subscribe();
    const secondRequest = backend.expectOne(request => request.url === second);
    expect(secondRequest.request.urlWithParams).toBe(second + '?v=123');
    secondRequest.flush({});
  });

  it('leaves external API URLs and other assets intact', () => {
    for (const url of [
      '/assets/logos/default.png',
      'https://fantasy-h2h.ru/api/fnts_tournament/sport_players_tour_stat/la_liga_2026/16',
    ]) {
      client.get(url).subscribe();
      const request = backend.expectOne(candidate => candidate.url === url);
      expect(request.request.urlWithParams).toBe(url);
      request.flush({});
    }
  });
});
