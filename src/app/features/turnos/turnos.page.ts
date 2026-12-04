import { Component, OnDestroy, OnInit, Optional } from '@angular/core';
import { Router } from '@angular/router';
import { DestinoSlot, RegionalItem, RegionalListItem } from '@core/models/turno.model';
import { SessionStore } from '@core/session/session.store';
import { UserService } from '@core/services/user.service';
import { TurnoFacade } from './turno.facade';

@Component({
  standalone: false,
  selector: 'app-turnos',
  templateUrl: './turnos.page.html',
  styleUrls: ['./turnos.page.scss'],
})
export class TurnosPage implements OnInit, OnDestroy {
  readonly origenGps$ = this.turnoFacade.origenGps$;
  readonly isLoadingGps$ = this.turnoFacade.isLoadingGps$;
  readonly errorGps$ = this.turnoFacade.errorGps$;
  readonly destinos$ = this.turnoFacade.destinos$;
  readonly viajaVacio$ = this.turnoFacade.viajaVacio$;
  readonly tipoRemolque$ = this.turnoFacade.tipoRemolque$;
  readonly esArticulado$ = this.turnoFacade.esArticulado$;
  readonly slotsDestinos$ = this.turnoFacade.slotsDestinos$;
  readonly regionalesCalculadas$ = this.turnoFacade.regionalesCalculadas$;
  readonly regionalesOrigenFiltradas$ = this.turnoFacade.regionalesOrigenFiltradas$;
  readonly filtroBusqueda$ = this.turnoFacade.filtroBusqueda$;
  readonly filtroOrigen$ = this.turnoFacade.filtroOrigen$;
  readonly canSubmit$ = this.turnoFacade.canSubmit$;
  readonly puedeGuardarDestinos$ = this.turnoFacade.puedeGuardarDestinos$;
  readonly isSubmitting$ = this.turnoFacade.isSubmitting$;
  readonly modalSelectorDestinosOpen$ = this.turnoFacade.modalSelectorDestinosTurnosOpen$;
  readonly modalSelectorOrigenOpen$ = this.turnoFacade.modalSelectorOrigenOpen$;

  constructor(
    private readonly router: Router,
    private readonly userService: UserService,
    public readonly turnoFacade: TurnoFacade,
    @Optional() private readonly sessionStore?: SessionStore
  ) {}

  async ngOnInit(): Promise<void> {
    const tieneSesion = Boolean(this.sessionStore?.isSessionValid() || this.userService.getToken());
    if (!tieneSesion) {
      await this.router.navigate(['/login']);
      return;
    }

    await this.turnoFacade.iniciarEnturnamiento(undefined, 'turnos');
  }

  ngOnDestroy(): void {
    this.turnoFacade.cerrarSelectorDestinos();
    this.turnoFacade.cerrarSelectorOrigen();
  }

  refrescarGps(): void {
    void this.turnoFacade.detectarUbicacionGps();
  }

  abrirSelectorOrigen(): void {
    this.turnoFacade.abrirSelectorOrigen();
  }

  cerrarSelectorOrigen(): void {
    this.turnoFacade.cerrarSelectorOrigen();
  }

  seleccionarOrigen(nombre: string): void {
    this.turnoFacade.seleccionarOrigen(nombre);
  }

  abrirSelectorDestinos(): void {
    this.turnoFacade.abrirSelectorDestinos('turnos');
  }

  cerrarSelectorDestinos(): void {
    this.turnoFacade.cerrarSelectorDestinos();
  }

  onToggleDestino(reg: RegionalListItem): void {
    if (!reg.bloqueada) {
      this.turnoFacade.toggleDestino(reg.nombre);
    }
  }

  removerDestinoPorIndice(index: number): void {
    this.turnoFacade.removerDestinoPorIndice(index);
  }

  guardarDestinos(): void {
    this.turnoFacade.guardarDestinos();
  }

  limpiarDestinos(): void {
    this.turnoFacade.limpiarDestinos();
  }

  setViajaVacio(val: 'SI' | 'NO'): void {
    this.turnoFacade.setViajaVacio(val);
  }

  setTipoRemolque(val: 'CONTENEDOR' | 'PLANCHA'): void {
    this.turnoFacade.setTipoRemolque(val);
  }

  onFiltroInput(event: Event): void {
    const target = event.target as HTMLInputElement | null;
    this.turnoFacade.setFiltro(target?.value || '');
  }

  limpiarFiltro(): void {
    this.turnoFacade.setFiltro('');
  }

  onFiltroOrigenInput(event: Event): void {
    const target = event.target as HTMLInputElement | null;
    this.turnoFacade.setFiltroOrigen(target?.value || '');
  }

  limpiarFiltroOrigen(): void {
    this.turnoFacade.setFiltroOrigen('');
  }

  trackByRegional(_index: number, item: RegionalItem | RegionalListItem): string {
    return item.nombre;
  }

  trackBySlot(_index: number, item: DestinoSlot): number {
    return item.index;
  }

  trackByIndex(index: number): number {
    return index;
  }

  async confirmarTurno(): Promise<void> {
    const result = await this.turnoFacade.confirmarTurno();
    if (result.success) {
      await this.router.navigate(['/home']);
    }
  }
}
