// O @quave/enum 1.0.0 não traz tipos; a forma tipada fica em core/enums/criar.ts.
declare module "@quave/enum" {
  export function createEnum(
    entries: Record<string, object>,
    options?: { defaultFields?: object },
  ): Record<string, unknown>;
}
