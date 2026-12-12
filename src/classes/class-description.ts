export interface ClassDescription {
  orElse(fallback: string): string;
  fold<T>(onAbsent: () => T, onPresent: (text: string) => T): T;
}

export class NoClassDescription implements ClassDescription {
  orElse(fallback: string): string {
    return fallback;
  }

  fold<T>(onAbsent: () => T): T {
    return onAbsent();
  }
}

export class TextClassDescription implements ClassDescription {
  constructor(private readonly text: string) {}

  orElse(): string {
    return this.text;
  }

  fold<T>(_onAbsent: () => T, onPresent: (text: string) => T): T {
    return onPresent(this.text);
  }
}
