declare module "lodash" {
  const lodash: Record<string, unknown>;
  export function debounce<T extends (...args: never[]) => unknown>(
    func: T,
    wait?: number
  ): (...args: Parameters<T>) => void;
  export default lodash;
}
