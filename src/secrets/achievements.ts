import { getState, patch } from '../core/store';
import type { SecretCode } from './codes';

export function registerCode(code: SecretCode): void {
  const state = getState();
  const codesFound = state.codesFound.includes(code.name) ? state.codesFound : [...state.codesFound, code.name];
  const achievements = state.achievements.includes(code.achievement)
    ? state.achievements
    : [...state.achievements, code.achievement];
  patch({ codesFound, achievements });
}
