import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  EventEmitter,
  Input,
  OnChanges,
  OnDestroy,
  OnInit,
  Output,
  SimpleChanges,
} from '@angular/core';
import {
  FormBuilder,
  FormControl,
  FormGroup,
  Validators,
} from '@angular/forms';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { DocumentoConsentimiento } from '@domain/consentimiento.model';

export interface SolicitudOtpPayload {
  cedula: string;
  placa: string;
  celular: string;
  aceptaHabeasData: boolean;
}

export interface VerificacionOtpPayload {
  cedula: string;
  placa: string;
  celular: string;
  codigo: string;
}

@Component({
  selector: 'app-paso-otp',
  templateUrl: './paso-otp.component.html',
  styleUrls: ['./paso-otp.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PasoOtpComponent implements OnInit, OnChanges, OnDestroy {
  @Input() cargando = false;
  @Input() errorMensaje: string | null = null;
  @Input() subpaso: 'SOLICITUD' | 'VERIFICACION' | 'CONDICIONES' = 'SOLICITUD';
  @Input() celularMask = '••••';
  @Input() reenviarEnSegundos = 0;
  @Input() intentosRestantes: number | null = null;
  @Input() documentoHabeasData: DocumentoConsentimiento | null = null;
  @Input() cargandoHabeasData = false;
  @Input() errorHabeasData: string | null = null;
  @Input() cedulaHabeasDataAceptada: string | null = null;
  @Input() documentoCondicionesGenerales: DocumentoConsentimiento | null = null;
  @Input() cargandoCondicionesGenerales = false;
  @Input() errorCondicionesGenerales: string | null = null;
  @Input() aceptandoCondicionesGenerales = false;
  @Input() aceptaCondicionesGenerales = false;
  @Input() condicionesGeneralesAceptadas = false;

  @Output() solicitarOtp = new EventEmitter<SolicitudOtpPayload>();
  @Output() verificarOtp = new EventEmitter<VerificacionOtpPayload>();
  @Output() cambiarDatos = new EventEmitter<void>();
  @Output() irALogin = new EventEmitter<void>();
  @Output() limpiarError = new EventEmitter<void>();
  @Output() reintentarCargaHabeasData = new EventEmitter<void>();
  @Output() cargarHabeasData = new EventEmitter<void>();
  @Output() aceptarHabeasData = new EventEmitter<string>();
  @Output() limpiarAceptacionHabeasData = new EventEmitter<void>();
  @Output() reintentarCargaCondicionesGenerales = new EventEmitter<void>();
  @Output() cambiarAceptacionCondicionesGenerales = new EventEmitter<boolean>();
  @Output() aceptarCondicionesGenerales = new EventEmitter<void>();

  datosForm!: FormGroup;
  pantallaSolicitud: 'CEDULA' | 'HABEAS_DATA' | 'DATOS' = 'CEDULA';
  codigoControl = new FormControl('', [
    Validators.required,
    Validators.pattern(/^[0-9]{6}$/),
  ]);
  tiempoRestanteReenvio = 0;

  private reenvioTimer: ReturnType<typeof setInterval> | null = null;
  private readonly destroy$ = new Subject<void>();

  constructor(
    private readonly fb: FormBuilder,
    private readonly changeDetector: ChangeDetectorRef,
  ) {}

  ngOnInit(): void {
    this.datosForm = this.fb.group({
      cedula: ['', [Validators.required, Validators.pattern(/^[0-9]{5,15}$/)]],
      placa: [
        '',
        [Validators.required, Validators.pattern(/^[a-zA-Z0-9\s\-]{5,8}$/)],
      ],
      celular: ['', [Validators.required, Validators.pattern(/^3[0-9]{9}$/)]],
      aceptaHabeasData: [false, Validators.requiredTrue],
      aceptaCondicionesGenerales: [false, Validators.requiredTrue],
    });
    this.datosForm
      .get('aceptaCondicionesGenerales')
      ?.valueChanges.pipe(takeUntil(this.destroy$))
      .subscribe((aceptada: boolean) => {
        this.cambiarAceptacionCondicionesGenerales.emit(Boolean(aceptada));
      });
    this.datosForm
      .get('cedula')
      ?.valueChanges.pipe(takeUntil(this.destroy$))
      .subscribe(() => {
        this.datosForm.get('aceptaHabeasData')?.setValue(false);
        if (this.pantallaSolicitud !== 'CEDULA') {
          this.pantallaSolicitud = 'CEDULA';
          this.limpiarAceptacionHabeasData.emit();
        }
      });
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['aceptaCondicionesGenerales'] && this.datosForm?.get('aceptaCondicionesGenerales')) {
      const control = this.datosForm.get('aceptaCondicionesGenerales');
      if (control?.value !== this.aceptaCondicionesGenerales) {
        control?.setValue(this.aceptaCondicionesGenerales, { emitEvent: false });
      }
    }
    if (
      changes['cedulaHabeasDataAceptada'] &&
      this.cedulaHabeasDataAceptada &&
      this.datosForm?.get('cedula')?.value === this.cedulaHabeasDataAceptada
    ) {
      this.datosForm.get('aceptaHabeasData')?.setValue(true);
      this.pantallaSolicitud = 'DATOS';
    }
    if (changes['subpaso']) {
      if (this.subpaso === 'VERIFICACION') {
        this.codigoControl.reset('');
        this.iniciarTemporizador(this.reenviarEnSegundos || 60);
      } else {
        this.limpiarTemporizador();
        this.codigoControl.reset('');
      }
    } else if (
      changes['reenviarEnSegundos'] &&
      this.subpaso === 'VERIFICACION' &&
      this.reenviarEnSegundos > 0
    ) {
      this.iniciarTemporizador(this.reenviarEnSegundos);
    }
  }

  ngOnDestroy(): void {
    this.limpiarTemporizador();
    this.destroy$.next();
    this.destroy$.complete();
  }

  get tiempoFormateado(): string {
    const mins = Math.floor(this.tiempoRestanteReenvio / 60);
    const secs = this.tiempoRestanteReenvio % 60;
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
  }

  get documentoDisponible(): boolean {
    return Boolean(
      this.documentoHabeasData?.contenido &&
      this.documentoHabeasData.contenido.trim().length > 0,
    );
  }

  get documentoCondicionesDisponible(): boolean {
    return Boolean(
      this.documentoCondicionesGenerales?.contenido &&
      this.documentoCondicionesGenerales.contenido.trim().length > 0,
    );
  }

  continuarConCondiciones(): void {
    if (
      this.cargando ||
      this.aceptandoCondicionesGenerales ||
      this.condicionesGeneralesAceptadas ||
      !this.documentoCondicionesDisponible ||
      !this.datosForm.get('aceptaCondicionesGenerales')?.value
    ) {
      this.datosForm.get('aceptaCondicionesGenerales')?.markAsTouched();
      return;
    }
    this.limpiarError.emit();
    this.aceptarCondicionesGenerales.emit();
  }

  enviarSolicitud(): void {
    if (this.datosForm.invalid || this.cargando) {
      this.datosForm.markAllAsTouched();
      return;
    }

    this.limpiarError.emit();
    const { cedula, placa, celular, aceptaHabeasData } = this.datosForm
      .value as SolicitudOtpPayload;
    this.solicitarOtp.emit({
      cedula: String(cedula || ''),
      placa: String(placa || ''),
      celular: String(celular || ''),
      aceptaHabeasData: Boolean(aceptaHabeasData),
    });
  }

  continuarDesdeCedula(): void {
    const control = this.datosForm.get('cedula');
    if (!control || control.invalid || this.cargando) {
      control?.markAsTouched();
      return;
    }

    this.limpiarError.emit();
    this.pantallaSolicitud = 'HABEAS_DATA';
    this.cargarHabeasData.emit();
  }

  aceptarAviso(): void {
    if (!this.documentoDisponible || !this.datosForm.get('aceptaHabeasData')?.value || this.cargando) {
      this.datosForm.get('aceptaHabeasData')?.markAsTouched();
      return;
    }
    this.limpiarError.emit();
    const cedula = String(this.datosForm.get('cedula')?.value || '').replace(/\D/g, '');
    this.aceptarHabeasData.emit(cedula);
  }

  volverACedula(): void {
    this.pantallaSolicitud = 'CEDULA';
    this.datosForm.get('aceptaHabeasData')?.setValue(false);
    this.datosForm.get('placa')?.reset('');
    this.datosForm.get('celular')?.reset('');
    this.limpiarAceptacionHabeasData.emit();
  }

  validarCodigo(): void {
    if (this.codigoControl.invalid || this.cargando) {
      return;
    }

    this.limpiarError.emit();
    const { cedula, placa, celular } = this.datosForm
      .value as SolicitudOtpPayload;
    this.verificarOtp.emit({
      cedula: String(cedula || ''),
      placa: String(placa || ''),
      celular: String(celular || ''),
      codigo: String(this.codigoControl.value || ''),
    });
  }

  reenviarCodigo(): void {
    if (this.tiempoRestanteReenvio > 0 || this.cargando) {
      return;
    }
    this.enviarSolicitud();
  }

  volverASolicitud(): void {
    this.limpiarTemporizador();
    this.codigoControl.reset('');
    this.cambiarDatos.emit();
  }

  onOtpInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    const clean = (input.value || '').replace(/\D/g, '').slice(0, 6);
    if (clean !== input.value) {
      input.value = clean;
    }
    this.codigoControl.setValue(clean);
  }

  private iniciarTemporizador(segundos: number): void {
    this.limpiarTemporizador();
    this.tiempoRestanteReenvio = Math.max(0, Math.floor(segundos));
    if (this.tiempoRestanteReenvio <= 0) {
      return;
    }
    this.reenvioTimer = setInterval(() => {
      if (this.tiempoRestanteReenvio > 0) {
        this.tiempoRestanteReenvio--;
        this.changeDetector.markForCheck();
      } else {
        this.limpiarTemporizador();
        this.changeDetector.markForCheck();
      }
    }, 1000);
  }

  private limpiarTemporizador(): void {
    if (this.reenvioTimer) {
      clearInterval(this.reenvioTimer);
      this.reenvioTimer = null;
    }
  }
}
