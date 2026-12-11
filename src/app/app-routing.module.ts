import { inject, NgModule } from '@angular/core';
import { CanActivateFn, DefaultUrlSerializer, Route, Router, RouterModule, Routes, UrlSerializer, UrlTree } from '@angular/router';
import { catchError, map, of } from 'rxjs';
import { MainPageComponent } from './components/main-page/main-page.component';
import { HomePageComponent } from './components/home-page/home-page.component';
import { TournamentCatalogService } from './service/tournament-catalog.service';

class LegacyHashUrlSerializer extends DefaultUrlSerializer {
  override parse(url: string): UrlTree {
    // Angular Location may strip the slash immediately before a fragment.
    return super.parse(url.replace(/^\/?(?:index\.html)?#(?=\/)/, ''));
  }
}

const supplyMissingYear: CanActivateFn = (route, state) => {
  if (route.queryParamMap.get('year')) return true;
  const router = inject(Router);
  const target = router.parseUrl(state.url);
  const path = '/' + route.url.map(segment => segment.path).join('/');
  return inject(TournamentCatalogService).loadTimeline().pipe(
    map(seasons => {
      // The catalog orders seasons newest first, including completed tournaments.
      const tournament = seasons.flatMap(season => season.tournaments)
        .find(item => item.status !== 'scheduled' && item.route.split('?')[0] === path);
      if (!tournament) return router.parseUrl('/tournaments');
      target.queryParams = { ...target.queryParams, year: tournament.yearStart };
      return target;
    }),
    catchError(() => of(router.parseUrl('/tournaments'))),
  );
};

const seasonRoute: Pick<Route, 'canActivate' | 'runGuardsAndResolvers'> = {
  canActivate: [supplyMissingYear],
  runGuardsAndResolvers: 'paramsOrQueryParamsChange',
};

const routes: Routes = [
  { path: '', component: HomePageComponent, pathMatch: 'full' },
  { path: 'tournaments', component: MainPageComponent, pathMatch: 'full' },
  { 
    path: 'spain/new', 
    ...seasonRoute,
    loadComponent: () => import('./components/league-h2h-page/league-h2h-page.component').then(m => m.LeagueH2HPageComponent),
    pathMatch: 'full' 
  },
  { 
    path: 'spain', 
    ...seasonRoute,
    loadComponent: () => import('./components/league-page/league-page.component').then(m => m.LeaguePageComponent)
  },
  { 
    path: 'champions-league/new', 
    ...seasonRoute,
    loadComponent: () => import('./components/league-h2h-page/league-h2h-page.component').then(m => m.LeagueH2HPageComponent),
    pathMatch: 'full' 
  },
  { 
    path: 'champions-league', 
    ...seasonRoute,
    loadComponent: () => import('./components/league-page/league-page.component').then(m => m.LeaguePageComponent)
  },
  { 
    path: 'world-cup/new', 
    ...seasonRoute,
    loadComponent: () => import('./components/league-h2h-page/league-h2h-page.component').then(m => m.LeagueH2HPageComponent),
    pathMatch: 'full' 
  },
  { 
    path: 'spain-cup', 
    loadComponent: () => import('./components/cup-page/cup-page.component').then(m => m.CupPageComponent)
  },
  { 
    path: 'club-world-cup', 
    ...seasonRoute,
    loadComponent: () => import('./components/cwc-page/cwc-page.component').then(m => m.CWCPageComponent)
  },
  {
    path: 'hall-of-fame',
    loadComponent: () => import('./components/hall-of-fame/hall-of-fame.component').then(m => m.HallOfFameComponent),
    pathMatch: 'full'
  },
  {
    path: 'rating',
    loadComponent: () => import('./components/rating-page/rating-page.component').then(m => m.RatingPageComponent),
    pathMatch: 'full'
  },
  {
    path: 'participants/:participantId',
    loadComponent: () => import('./components/participant-profile/participant-profile.component').then(m => m.ParticipantProfileComponent),
    pathMatch: 'full'
  },
  {
    path: 'draw',
    loadComponent: () => import('./components/draw-page/draw-page.component').then(m => m.DrawPageComponent),
    pathMatch: 'full'
  },
  {
    path: 'retro/:tournamentId',
    loadComponent: () => import('./components/retro-tournament-page/retro-tournament-page.component').then(m => m.RetroTournamentPageComponent),
    pathMatch: 'full'
  },
  { path: '**', redirectTo: '', pathMatch: 'full' },
];

@NgModule({
  imports: [RouterModule.forRoot(routes)],
  providers: [{ provide: UrlSerializer, useClass: LegacyHashUrlSerializer }],
  exports: [RouterModule]
})
export class AppRoutingModule { }
