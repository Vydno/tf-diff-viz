/** Types for the test that reads the example workflows. */
export interface Variant {
  name: string;
  source: string;
}
export function exampleFiles(): string[];
export function variants(source: string, file: string): Variant[];
