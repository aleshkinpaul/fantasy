import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { RouterTestingHarness, RouterTestingModule } from '@angular/router/testing';
import { of, Subject } from 'rxjs';
import { MatchHistoryDataService } from '../../match-center/match-history-data.service';
import { MatchHistoryIndex } from '../../match-center/match-center.models';
import { PersonalizationService } from '../../service/personalization.service';
import { RealClubCatalogService } from '../../service/real-club-catalog.service';
import { LeagueH2HPageComponent } from './league-h2h-page.component';

describe('schedule on a direct link', () => {
  let history: jasmine.Spy;
  beforeEach(() => {
    history = jasmine.createSpy('load history');
    TestBed.configureTestingModule({
      imports: [
        HttpClientTestingModule,
        RouterTestingModule.withRoutes([{ path: 'spain/new', component: LeagueH2HPageComponent }]),
      ],
      providers: [
        { provide: MatchHistoryDataService, useValue: { load: history } },
        { provide: PersonalizationService, useValue: { state$: of({ mode: 'guest' }) } },
        { provide: RealClubCatalogService, useValue: { index$: of(new Map()) } },
      ],
    });
  });

  it('renders the calendar before live scores and keeps the pairs if the API fails', async () => {
    const http = TestBed.inject(HttpTestingController);
    const page = await RouterTestingHarness.create('/spain/new?year=2026&tabId=2&confTabId=2');
    const teams = ['home', 'away'];
    const stage = { firstTour: 1, lastTour: 1, leagues: [{ name: 'Conference', profiles: teams }] };
    http.expectOne('/assets/data/seasons/2026-27/spain.json').flush({
      config: {
        type: 'spain', yearStart: 2026, prizes: [], squad_link: '/scores', tour_link: '/players/',
        stages: [stage, { firstTour: 2, lastTour: 2, leagues: [{ name: 'Primera', profiles: teams }] }],
        matches: { 1: [{ home: 'away', away: 'home' }], 2: [{ home: 'home', away: 'away' }] },
      },
      profiles: teams.map(id => ({ id, name: id, teamName: id, logo: '' })),
    });
    const scores = http.expectOne('/scores');
    page.detectChanges();
    const element = page.routeNativeElement!;
    expect(element.querySelector('h2.h2-title')?.textContent).toBe('Primera');
    expect(element.querySelectorAll('app-schedule .opponent-button').length).toBe(2);
    expect(element.querySelector('app-default-loader, .green-bg, .red-bg, .grey-bg')).toBeNull();

    scores.flush('unavailable', { status: 503, statusText: 'Unavailable' });
    page.detectChanges();
    expect(element.querySelectorAll('app-schedule .opponent-button').length).toBe(2);
    expect(element.querySelector('.load-error button')?.textContent).toContain('Повторить');
    http.verify();
  });
  it('opens a bookmarked match before scores, and loads, cancels and retries history on demand', async () => {
    const http = TestBed.inject(HttpTestingController);
    const schedule = '/spain/new?year=2026&tabId=1&confTabId=2';
    const match = schedule + '&matchTour=1&matchHome=h&matchAway=a';
    const page = await RouterTestingHarness.create(match);
    const ids = ['h', 'a'];
    const profiles = ids.map(id => ({
      id, name: id, teamName: 'Клуб ' + id, logo: '', score: 0,
      team: { title: 'Клуб ' + id, results_by_tour: {}, rosters_by_tour: {} },
      results: { points: {}, fo: {}, diff_fo: {} },
    }));
    const config = {
      type: 'spain', yearStart: 2026, yearEnd: 2027, prizes: [],
      stages: [{ name: 'Этап', firstTour: 1, lastTour: 1, leagues: [{ name: 'Liga', profiles: ids }] }],
      matches: { 1: [{ home: 'h', away: 'a' }] },
      dataSource: { lifecycle: 'archived', snapshot: { viewUrl: '/snapshot', schemaVersion: 1 } },
    };
    http.expectOne('/assets/data/seasons/2026-27/spain.json').flush({ config, profiles });
    const scores = http.expectOne('/snapshot');
    page.detectChanges();
    const element = page.routeNativeElement!;
    const dialog = element.querySelector('[role=dialog]');
    expect(dialog?.querySelector('.home-team strong')?.textContent).toBe('Клуб h');
    expect(dialog?.textContent).toContain('Загружаем данные матча');
    expect(history).not.toHaveBeenCalled();

    scores.flush({
      schemaVersion: 1, config, profiles, squadDetails: [], prizes: [], lastTour: 0,
      squads: { data: { players: Object.fromEntries(profiles.map(p => [p.id, p])), tours: {} } },
      playersRating: [], sportPlayersByTour: {},
    });
    http.expectOne('/assets/data/forecasts/manifest.json').flush({ snapshots: [] });
    page.detectChanges();
    expect(element.querySelector('[role=dialog]')).toBe(dialog);
    expect(history).not.toHaveBeenCalled();
    const expand = () => {
      element.querySelector<HTMLButtonElement>('.history-action')!.click();
      page.detectChanges();
    };
    const pending = new Subject<MatchHistoryIndex>();
    const retry = new Subject<MatchHistoryIndex>();
    history.and.returnValues(pending, retry, of({ records: [], participantIdByProfileId: {}, seasons: ['2026'] }));
    expand();
    expect(pending.observed).toBeTrue();
    expect(element.querySelector<HTMLButtonElement>('.history-action')?.disabled).toBeTrue();
    await page.navigateByUrl(schedule);
    expect(pending.observed).toBeFalse();
    expect(element.querySelector('[role=dialog]')).toBeNull();

    await page.navigateByUrl(match);
    expand();
    retry.error(new Error('offline'));
    page.detectChanges();
    expect(element.querySelector('.history-action')?.textContent).toContain('Повторить');
    expand();
    expect(element.querySelector('.history-scope')?.textContent).toContain('Все турниры');
    await page.navigateByUrl(schedule);
    await page.navigateByUrl(match);
    expect(element.querySelector('.history-scope')?.textContent).toContain('Все турниры');
    expect(history).toHaveBeenCalledTimes(3);
    http.verify();
  });
});
