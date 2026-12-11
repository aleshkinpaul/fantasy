import { HTTP_INTERCEPTORS, HttpClientModule } from '@angular/common/http';
import { APP_INITIALIZER, importProvidersFrom, isDevMode } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';

import { AppComponent } from './app/app.component';
import { AppRoutingModule } from './app/app-routing.module';
import { LoaderInterceptor } from './app/interceptors/loader.interceptor';
import { SeasonDataCacheInterceptor } from './app/interceptors/season-data-cache.interceptor';
import { TournamentDataVersionService } from './app/service/tournament-data-version.service';

bootstrapApplication(AppComponent, {
  providers: [
    importProvidersFrom(AppRoutingModule, HttpClientModule),
    {
      provide: APP_INITIALIZER,
      useFactory: (versions: TournamentDataVersionService) => () => isDevMode() ? undefined : versions.start(),
      deps: [TournamentDataVersionService],
      multi: true,
    },
    { provide: HTTP_INTERCEPTORS, useClass: LoaderInterceptor, multi: true },
    { provide: HTTP_INTERCEPTORS, useClass: SeasonDataCacheInterceptor, multi: true },
  ],
})
  .catch(err => console.error(err));
