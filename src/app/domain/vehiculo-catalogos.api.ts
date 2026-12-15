import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { OpcionCatalogo } from '@core/models/opcion-catalogo.model';
import { CatalogoNombre } from '@core/models/tramite-registro.model';
import { CatalogosAppApi } from './catalogos-app.api';

/**
 * Catálogos del formulario de vehículo, sobre los de Aldia (`/app/catalogos`).
 * CatalogosAppApi devuelve una lista vacía cuando falla y la deja en caché: antes de reintentar hay
 * que llamar a `limpiarCache()`.
 */
@Injectable({ providedIn: 'root' })
export class VehiculoCatalogosApi {
  constructor(private readonly catalogos: CatalogosAppApi) {}

  clases(): Observable<OpcionCatalogo[]> {
    return this.pedir('clasevehiculo');
  }

  marcas(): Observable<OpcionCatalogo[]> {
    return this.pedir('marcavehiculo');
  }

  colores(): Observable<OpcionCatalogo[]> {
    return this.pedir('color');
  }

  carrocerias(): Observable<OpcionCatalogo[]> {
    return this.pedir('carroceria');
  }

  proveedoresGps(): Observable<OpcionCatalogo[]> {
    return this.pedir('proveedorgps');
  }

  lineasDeMarca(marcaId: string): Observable<OpcionCatalogo[]> {
    return this.pedir('claselinea', Number(marcaId));
  }

  limpiarCache(): void {
    this.catalogos.clearCache();
  }

  private pedir(nombre: CatalogoNombre, marcaId?: number): Observable<OpcionCatalogo[]> {
    return this.catalogos
      .obtenerCatalogo(nombre, marcaId)
      .pipe(map((items) => items.map(({ id, nombre: texto }) => ({ id: String(id), nombre: texto }))));
  }
}
