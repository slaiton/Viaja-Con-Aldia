import { Component, NgZone, OnDestroy, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { firstValueFrom, Observable, Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { defaultIfEmpty } from 'rxjs/operators';
import { AuthService } from '@core/services/auth.service';
import { CoreLoggerService } from '@core/services/core-logger.service';
import { SessionStore } from '@core/session/session.store';

import { PlatformNetworkService } from '@core/platform/network-platform.service';
import { App, URLOpenListenerEvent } from '@capacitor/app';
import { LocalNotifications } from '@capacitor/local-notifications';
import { UserService } from './core/services/user.service';
import { Platform, ActionSheetController } from '@ionic/angular';
import { PhotoService } from './core/services/photo.service';
import { DocumentosFacade } from './features/datos/documentos.facade';

@Component({
  selector: 'app-root',
  templateUrl: 'app.component.html',
  styleUrls: ['app.component.scss'],
})
export class AppComponent implements OnInit, OnDestroy {
  public readonly tieneAlertasDocumentos$: Observable<boolean>;
  public readonly totalAlertasDocumentos$: Observable<number>;
  private readonly destroy$ = new Subject<void>();
  usserLogged: any;

  statusNet!: boolean;
  statusDoc: any = true;
  docs: any = [];
  isMobile: any;

  public appPages = [
    { title: 'Inicio', url: '/home', icon: 'home', hidden: false },
    { title: 'Mis datos', url: '/datos', icon: 'person-circle', hidden: false },
    { title: 'Turnos', url: '/turnos', icon: 'archive', hidden: false },
    { title: 'Mis Vehiculos', url: '/vehiculos', icon: 'briefcase' },
    { title: 'Pre Operacional', url: '/preform', icon: 'clipboard' },
    // { title: 'Pruebas', url: '/pruebas', icon: 'flashlight' },
    // { title: 'Archived', url: '/folder/Archived', icon: 'archive' },
    // { title: 'Trash', url: '/folder/Trash', icon: 'trash' },
    // { title: 'Spam', url: '/folder/Spam', icon: 'warning' },
  ];
  // public labels = ['Family', 'Friends', 'Notes', 'Work', 'Travel', 'Reminders'];
  constructor(
    private auth: AuthService,
    private user: UserService,
    private router: Router,
    private photo: PhotoService,
    private ngZone: NgZone,
    private platform: Platform,
    private actionSheetCtrl: ActionSheetController,
    private docFacade: DocumentosFacade,
    private readonly coreLogger: CoreLoggerService,
    private readonly networkPlatform: PlatformNetworkService,
    private readonly sessionStore: SessionStore,
  ) {
    this.tieneAlertasDocumentos$ = this.docFacade.tieneAlertasVencimiento$;
    this.totalAlertasDocumentos$ = this.docFacade.totalAlertas$;
    this.isMobile = this.platform.is('mobile');
    this.initialize();
  }

  conductor: any;
  nombre: any;
  estado: any;
  placa: any;
  marca: any;
  carroceria: any;
  clase_vehiculo: any;
  clase_estado: any;
  token: any;
  public fotoUser: any = '';
  model: any = {};

  initialize() {
    App.addListener('appUrlOpen', (event: URLOpenListenerEvent) => {
      this.ngZone.run(() => {
        const domain = 'www.3slogistica.com';
        this.user.validateCap();
        const pathArray = event.url.split(domain);
        const appPath = pathArray.pop();

        if (appPath) {
          this.router.navigateByUrl(appPath);
        }
      });
    });
  }

  private dataUserInFlight: Promise<void> | null = null;

  async ngOnInit() {
    this.token = this.auth.getToken();

    this.networkPlatform.isOnline$
      .pipe(takeUntil(this.destroy$))
      .subscribe((connected) => {
        this.ngZone.run(() => {
          this.chageNetWorkStatus({ connected });
        });
      });

    await this.getData();
    if (this.statusLogin()) {
      this.docFacade.verificarAlertasVencimiento().catch(() => {
        this.coreLogger.logSafeError(
          'AppComponent.verificarAlertasVencimiento fallo',
        );
      });
    }
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  async getData() {
    this.auth.onChange.subscribe((data) => {
      this.token = this.auth.getToken();
    });

    await this.getDataUser();
  }

  async getDataUser() {
    if (!this.token) {
      return;
    }

    if (this.dataUserInFlight) {
      return this.dataUserInFlight;
    }

    const promise = this.ejecutarCargaDataUser();
    this.dataUserInFlight = promise;
    try {
      await promise;
    } finally {
      if (this.dataUserInFlight === promise) {
        this.dataUserInFlight = null;
      }
    }
  }

  private async ejecutarCargaDataUser() {
    try {
      const data = await this.auth.getUser3sL(this.token);
      if (!data?.data?.length) {
        return;
      }

      const datos = data.data[0];
      this.conductor = datos.nombreTercerox.toLowerCase();
      this.nombre = this.conductor.split(' ')[0];
      // this.estado = datos.estado;

      this.placa = datos.numeroPlacaxxx;
      // this.carroceria = datos.carroceria;
      // this.marca = datos.marca;
      // this.clase_vehiculo = datos.clase_vehiculo;
      // this.fotoUser = datos.apiFotoConductor;

      await this.getDocument(
        datos.codigoTercerox,
        'fotoperfil',
        'conductor',
      ).then((doc: any) => {
        if (doc['code'] !== '204') {
          this.fotoUser = doc.data.fotoperfil;
        }
      });

      this.placa =
        datos.numeroPlacaxxx.substr(0, 3) +
        ' - ' +
        datos.numeroPlacaxxx.substr(3, 5);

      if (datos.numeroEstadoxx == 'ACTIVO') {
        this.estado = 'ACTIVO';
        this.clase_estado = 'badge text-bg-success';
      } else {
        this.estado = 'INACTIVO';
        this.clase_estado = 'badge text-bg-danger';
        this.appPages[2].hidden = true;
      }
    } catch {
      this.coreLogger.logSafeError('AppComponent.getDataUser fallo');
    }
  }

  async getDocument(
    codigo: string,
    tipo: string,
    tipoRegistro: string,
  ): Promise<unknown> {
    const resp = await firstValueFrom(
      this.photo
        .getFotoTercero(codigo, tipo, tipoRegistro)
        .pipe(defaultIfEmpty(null)),
    );
    return resp;
  }

  checkStatus(status: any) {
    this.statusNet = status?.connected;
    this.getDataUser();
  }

  chageNetWorkStatus(status: any) {
    this.statusNet = status?.connected;
    if (!this.statusNet) {
      this.model = {
        background: 'assets/imgs/12.png',
        title: 'Sin Conexion',
        subtitle: 'No tienes conexion a internet',
        description: 'Intenta nuevamente',
        titleColor: 'dark',
        color: 'meduim',
        button: 'Cargar',
        buttonColor: 'dark',
      };
    } else {
      this.getDataUser();
    }
  }

  async executeNotification(
    id: any,
    title: any,
    body: any,
    largeBody: any,
    sumaryBody: any,
  ) {
    await LocalNotifications.schedule({
      notifications: [
        {
          id: id,
          title: title,
          body: body,
          largeBody: largeBody,
          summaryText: sumaryBody,
        },
      ],
    });
  }

  statusLogin() {
    return this.auth.getToken();
  }

  logout() {
    return this.auth.logout();
  }

  async openPerfilMenu() {
    // Se lee al abrir: el conductor puede cambiar de vehículo sin cerrar la sesión.
    const placa = this.sessionStore.getPlacaActiva();
    const actionSheet = await this.actionSheetCtrl.create({
      header: (this.conductor || 'Mi Perfil').toUpperCase(),
      subHeader: placa ? `Vehículo: ${placa}` : undefined,
      buttons: [
        {
          text: 'Mis Documentos',
          icon: 'document-text-outline',
          handler: () => {
            this.router.navigate(['/datos']);
          },
        },
        {
          text: 'Mis Vehículos',
          icon: 'car-sport-outline',
          handler: () => {
            this.router.navigate(['/vehiculos']);
          },
        },
        {
          text: 'Cerrar Sesión',
          role: 'destructive',
          icon: 'log-out-outline',
          handler: () => {
            this.logout();
          },
        },
        {
          text: 'Cancelar',
          role: 'cancel',
          icon: 'close',
        },
      ],
    });
    await actionSheet.present();
  }
}
