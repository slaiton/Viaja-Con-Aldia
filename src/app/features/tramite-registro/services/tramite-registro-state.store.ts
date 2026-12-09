import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';
import {
  INITIAL_TRAMITE_STATE,
  TramiteRegistroState
} from './tramite-registro-error.helper';

@Injectable()
export class TramiteRegistroStateStore {
  private readonly stateSubject = new BehaviorSubject<TramiteRegistroState>(INITIAL_TRAMITE_STATE);
  readonly state$ = this.stateSubject.asObservable();

  get snapshot(): TramiteRegistroState {
    return this.stateSubject.getValue();
  }

  patchState(partial: Partial<TramiteRegistroState>): void {
    this.stateSubject.next({ ...this.snapshot, ...partial });
  }
}
