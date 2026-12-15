declare module 'meta-capi-param-builder-clientjs' {
  export function processAndCollectParams(url?: string | null): {
    _fbc?: string;
    _fbp?: string;
    [key: string]: string | undefined;
  };
  export function processAndCollectAllParams(
    url?: string | null,
    getIpFn?: () => string | Promise<string>,
  ): Promise<{
    _fbc?: string;
    _fbp?: string;
    _fbi?: string;
    [key: string]: string | undefined;
  }>;
  export function getFbc(): string | null;
  export function getFbp(): string | null;
  export function getClientIpAddress(): string | null;
  export function getNormalizedAndHashedPII(piiValue: string, dataType: string): string | null;
}
