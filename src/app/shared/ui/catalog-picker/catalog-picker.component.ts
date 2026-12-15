import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  EventEmitter,
  Input,
  OnChanges,
  Output,
  SimpleChanges,
  forwardRef,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { IonicModule } from '@ionic/angular';
import { OpcionCatalogo } from '@core/models/opcion-catalogo.model';
import { filtrarPorNombre } from '@shared/utils/texto';

/**
 * Campo para elegir una opción de un catálogo largo (clase, marca, línea, color...).
 * Abre una lista con búsqueda. Funciona con formularios reactivos: el valor es la opción elegida.
 */
@Component({
  selector: 'app-catalog-picker',
  standalone: true,
  imports: [CommonModule, IonicModule],
  templateUrl: './catalog-picker.component.html',
  styleUrls: ['./catalog-picker.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => CatalogPickerComponent),
      multi: true,
    },
  ],
})
export class CatalogPickerComponent<T extends OpcionCatalogo = OpcionCatalogo>
  implements ControlValueAccessor, OnChanges
{
  @Input({ required: true }) etiqueta = '';
  @Input() opciones: readonly T[] = [];
  @Input() cargando = false;
  @Input() placeholder = 'Elegir';
  @Input() textoSinOpciones = 'No hay opciones disponibles.';
  /** Texto de error ya decidido por el formulario (por ejemplo, solo si el campo fue tocado). */
  @Input() error: string | null = null;
  @Output() seleccion = new EventEmitter<T>();

  valor: T | null = null;
  abierto = false;
  busqueda = '';
  filtradas: T[] = [];
  deshabilitado = false;

  private onChange: (valor: T | null) => void = () => undefined;
  private onTouched: () => void = () => undefined;

  constructor(private readonly cdr: ChangeDetectorRef) {}

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['opciones'] && this.abierto) {
      this.filtradas = filtrarPorNombre(this.opciones, this.busqueda);
    }
  }

  abrir(): void {
    if (this.deshabilitado) return;
    this.busqueda = '';
    this.filtradas = [...this.opciones];
    this.abierto = true;
  }

  cerrar(): void {
    if (!this.abierto) return;
    this.abierto = false;
    this.onTouched();
  }

  buscar(evento: Event): void {
    this.busqueda = (evento as CustomEvent<{ value?: string | null }>).detail?.value ?? '';
    this.filtradas = filtrarPorNombre(this.opciones, this.busqueda);
  }

  elegir(opcion: T): void {
    this.valor = opcion;
    this.onChange(opcion);
    this.seleccion.emit(opcion);
    this.cerrar();
  }

  trackById(_: number, opcion: T): string {
    return opcion.id;
  }

  writeValue(valor: T | null): void {
    this.valor = valor ?? null;
    this.cdr.markForCheck();
  }

  registerOnChange(fn: (valor: T | null) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(deshabilitado: boolean): void {
    this.deshabilitado = deshabilitado;
    this.cdr.markForCheck();
  }
}
