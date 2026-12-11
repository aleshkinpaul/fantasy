import { HttpBackend, HttpClient } from '@angular/common/http';
import { DestroyRef, Injectable, NgZone } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, exhaustMap, filter, firstValueFrom, fromEvent, interval, map, merge, of, take, timeout } from 'rxjs';

interface DataManifest {
  version: string;
  files: Record<string, string>;
}

@Injectable({ providedIn: 'root' })
export class TournamentDataVersionService {
  // Bypass both the data cache and the full-screen loading indicator for update checks.
  private readonly http: HttpClient;
  private readonly visit = Date.now().toString();
  private manifest: DataManifest | null = null;

  constructor(backend: HttpBackend, private zone: NgZone, private destroyRef: DestroyRef) {
    this.http = new HttpClient(backend);
  }

  versionFor(path: string): string {
    return this.manifest?.files[path] ?? this.visit;
  }

  async start(): Promise<void> {
    this.manifest = await firstValueFrom(this.readManifest());
    this.zone.runOutsideAngular(() => {
      merge(interval(5 * 60_000), fromEvent(document, 'visibilitychange')).pipe(
        filter(() => document.visibilityState === 'visible'),
        exhaustMap(() => this.readManifest()),
        filter(next => next !== null && next.version !== this.manifest?.version),
        take(1),
        takeUntilDestroyed(this.destroyRef),
      ).subscribe(() => window.location.reload());
    });
  }

  private readManifest() {
    return this.http.get<DataManifest>('/tournament-data-version.json', {
      params: { check: Date.now() },
    }).pipe(
      timeout(3000),
      map(value => /^[a-f0-9]{64}$/.test(value?.version) && value.files ? value : null),
      catchError(() => of(null)),
    );
  }
}
