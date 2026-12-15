import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { OtpInputComponent } from './otp-input.component';

@Component({
  standalone: true,
  imports: [OtpInputComponent, ReactiveFormsModule],
  template: `<app-otp-input [longitud]="6" [formControl]="control" (completo)="completos.push($event)"></app-otp-input>`,
})
class AnfitrionComponent {
  control = new FormControl('', { nonNullable: true });
  completos: string[] = [];
}

describe('OtpInputComponent', () => {
  let fixture: ComponentFixture<AnfitrionComponent>;
  let anfitrion: AnfitrionComponent;
  let input: HTMLInputElement;

  const escribir = (valor: string): void => {
    input.value = valor;
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  };

  const casillas = (): string[] =>
    Array.from(fixture.nativeElement.querySelectorAll('.otp-casilla') as NodeListOf<HTMLElement>).map((c) =>
      (c.textContent ?? '').trim(),
    );

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [AnfitrionComponent] }).compileComponents();
    fixture = TestBed.createComponent(AnfitrionComponent);
    anfitrion = fixture.componentInstance;
    fixture.detectChanges();
    input = fixture.nativeElement.querySelector('input');
  });

  it('usa teclado numérico y autocompletado del SMS', () => {
    expect(input.getAttribute('inputmode')).toBe('numeric');
    expect(input.getAttribute('autocomplete')).toBe('one-time-code');
    expect(input.getAttribute('maxlength')).toBe('6');
  });

  it('deja solo dígitos y los muestra en las casillas', () => {
    escribir('12a-3');
    expect(anfitrion.control.value).toBe('123');
    expect(casillas()).toEqual(['1', '2', '3', '', '', '']);
  });

  it('recorta lo pegado a la longitud y avisa que está completo', () => {
    escribir('12345678');
    expect(anfitrion.control.value).toBe('123456');
    expect(anfitrion.completos).toEqual(['123456']);
  });

  it('muestra el valor que pone el formulario', () => {
    anfitrion.control.setValue('98');
    fixture.detectChanges();
    expect(casillas().slice(0, 3)).toEqual(['9', '8', '']);
  });
});
