import type { SecretCode } from './codes';

export const BUFFER_LIMIT = 24;
export const IDLE_RESET_MS = 1_200;

function endsWith(buffer: readonly string[], tokens: readonly string[]): boolean {
  if (tokens.length > buffer.length) return false;
  const offset = buffer.length - tokens.length;
  return tokens.every((token, index) => buffer[offset + index] === token);
}

/** Buffer of key codes with idle reset. Prefixes never fire, matches clear the buffer. */
export class Matcher {
  private buffer: string[] = [];
  private timer: ReturnType<typeof setTimeout> | null = null;

  constructor(
    private readonly codes: readonly SecretCode[],
    private readonly onMatch: (code: SecretCode) => void,
    private readonly now: () => number = () => Date.now(),
  ) {}

  push(token: string): SecretCode | null {
    this.buffer.push(token);
    if (this.buffer.length > BUFFER_LIMIT) this.buffer.shift();
    if (this.timer !== null) clearTimeout(this.timer);
    this.timer = setTimeout(() => this.reset(), IDLE_RESET_MS);

    for (const code of this.codes) {
      if (endsWith(this.buffer, code.tokens)) {
        this.reset();
        this.onMatch(code);
        return code;
      }
    }
    // Keep the most recent window so a valid suffix can still complete.
    if (this.buffer.length > BUFFER_LIMIT) this.buffer = this.buffer.slice(-BUFFER_LIMIT);
    return null;
  }

  reset(): void {
    this.buffer = [];
    if (this.timer !== null) clearTimeout(this.timer);
    this.timer = null;
  }

  size(): number {
    return this.buffer.length;
  }

  ageMs(): number {
    return this.now();
  }
}
