export interface SecretCode {
  name: string;
  tokens: string[];
  achievement: string;
}

export const CODES: SecretCode[] = [
  { name: 'KONAMI', tokens: ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'KeyB', 'KeyA'], achievement: '30 LIVES' },
  { name: 'DOTA', tokens: ['KeyD', 'KeyO', 'KeyT', 'KeyA'], achievement: 'OLD SIGNAL' },
  { name: 'REWIND', tokens: ['KeyR', 'KeyE', 'KeyW', 'KeyI', 'KeyN', 'KeyD'], achievement: 'DO NOT REWIND' },
  { name: 'CAT', tokens: ['KeyC', 'KeyA', 'KeyT'], achievement: 'GOOD CAT' },
  { name: 'FORGE', tokens: ['KeyF', 'KeyO', 'KeyR', 'KeyG', 'KeyE'], achievement: 'WE FORGE FEAR' },
  { name: 'SLEEP', tokens: ['KeyS', 'KeyL', 'KeyE', 'KeyE', 'KeyP'], achievement: 'NIGHT SHIFT' },
  { name: 'COFFEE', tokens: ['KeyC', 'KeyO', 'KeyF', 'KeyF', 'KeyE', 'KeyE'], achievement: 'WRONG FUEL' },
  { name: 'MANUAL', tokens: ['KeyM', 'KeyA', 'KeyN', 'KeyU', 'KeyA', 'KeyL'], achievement: 'RTFM' },
];
