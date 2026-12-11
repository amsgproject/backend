export interface ProgramDescription {
  orElse(fallback: string): string;
  fold<T>(onAbsent: () => T, onPresent: (text: string) => T): T;
}

export class NoDescription implements ProgramDescription {
  orElse(fallback: string): string {
    return fallback;
  }

  fold<T>(onAbsent: () => T): T {
    return onAbsent();
  }
}

export class TextDescription implements ProgramDescription {
  constructor(private readonly text: string) {}

  orElse(): string {
    return this.text;
  }

  fold<T>(_onAbsent: () => T, onPresent: (text: string) => T): T {
    return onPresent(this.text);
  }
}
