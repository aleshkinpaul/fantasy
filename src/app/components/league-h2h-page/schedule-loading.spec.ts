import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { RouterTestingHarness, RouterTestingModule } from '@angular/router/testing';
import { of } from 'rxjs';
import { PersonalizationService } from '../../service/personalization.service';
import { RealClubCatalogService } from '../../service/real-club-catalog.service';
import { LeagueH2HPageComponent } from './league-h2h-page.component';

describe('schedule on a direct link', () => {
  it('renders the calendar before live scores and keeps the pairs if the API fails', async () => {
    TestBed.configureTestingModule({
      imports: [
        HttpClientTestingModule,
        RouterTestingModule.withRoutes([{ path: 'spain/new', component: LeagueH2HPageComponent }]),
      ],
      providers: [
        { provide: PersonalizationService, useValue: { state$: of({ mode: 'guest' }) } },
        { provide: RealClubCatalogService, useValue: { index$: of(new Map()) } },
      ],
    });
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
});
