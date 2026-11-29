/** Compile-time probe: the annotated literal is checked by `bun run check-types`. */
export type IsAssignable<T, U> = [T] extends [U] ? true : false;
