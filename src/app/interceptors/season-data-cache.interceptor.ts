import { HttpEvent, HttpHandler, HttpInterceptor, HttpRequest } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';

const seasonDataPath = /^\/assets\/data\/seasons\/\d{4}-\d{2}\/[\w-]+\.json$/;

@Injectable()
export class SeasonDataCacheInterceptor implements HttpInterceptor {
  private readonly pageVersion = Date.now().toString();

  intercept(request: HttpRequest<unknown>, next: HttpHandler): Observable<HttpEvent<unknown>> {
    if (request.method !== 'GET' || !seasonDataPath.test(request.url)) {
      return next.handle(request);
    }

    // Reuse a URL during this page load, but bypass season data cached on earlier visits.
    return next.handle(request.clone({ params: request.params.set('v', this.pageVersion) }));
  }
}
