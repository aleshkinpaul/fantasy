import { HttpEvent, HttpHandler, HttpInterceptor, HttpRequest } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { TournamentDataVersionService } from '../service/tournament-data-version.service';

@Injectable()
export class SeasonDataCacheInterceptor implements HttpInterceptor {
  constructor(private versions: TournamentDataVersionService) {}

  intercept(request: HttpRequest<unknown>, next: HttpHandler): Observable<HttpEvent<unknown>> {
    const path = request.url.split('?')[0];
    if (request.method !== 'GET' || !/^\/?assets\/data\/.+\.json$/.test(path)) {
      return next.handle(request);
    }

    const version = this.versions.versionFor(path.startsWith('/') ? path : '/' + path);
    return next.handle(request.clone({ params: request.params.set('v', version) }));
  }
}
