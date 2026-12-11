import { Pipe, PipeTransform } from '@angular/core';

@Pipe({
  name: 'internalRouteHref',
  standalone: true,
})
export class InternalRouteHrefPipe implements PipeTransform {
  transform(route: string | null | undefined): string | null {
    if (!route) return null;
    if (route.startsWith('/#/')) return route.slice(2);
    if (route.startsWith('#/')) return route.slice(1);
    if (/^(?:[a-z]+:|#|\/)/i.test(route)) return route;
    return '/' + route;
  }
}
